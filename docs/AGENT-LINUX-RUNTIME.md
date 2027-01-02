---
title: AGENT-LINUX-RUNTIME
status: draft design note; the run helper and the key sealing get their independent reviews (AGENT-PLAN §9 rule 6) from it, before their code. Built so far: the channel's Unix-socket end (vettid/vettid-agent#55), the connector service, its accounts check and units (#121), the data key as a systemd credential (#123), and the run helper without its administrator check (#125), which refuses inputs and outputs as `not_supported`; the administrator check (§11.1 to §11.3, §11.5; part 3b, #126, merged as 7dbf346), the checker oneshot's pass and files (C1, #136) and its questions to logind and polkitd (C2, #139, merged as 80ff9dd) and the run helper's check that its hidden paths stay hidden (C3, #141, merged as e1041cf; its install half is not built); the held-groups scan in the checker (C6, #148, #156) and in the helper (C6b, #159), the scan of polkit's rules (C7b, #155, #157), the root-uid rule (#158) and the subset rule (C7c, #160). Built as installer functions that `install` does not call yet (Linux `install` is a stub): the checker's units (C4, #146), the writing of `varlink.json` and the unit's Varlink hidden list (C5, #151; so today only `/run/dbus` and `/run/systemd/private` are hidden and no Varlink socket is judged) and the shared policy-check units (C7a, #154). Built since, as the policy-check oneshot's `admin.json` half (C7d onward, vettid/vettid-agent#229 and earlier): the policy part's D and M; the boot stamps (`boot_id`, `written_boottime`, `order_boottime`); the digests and the scan of `/etc/subgid` and `nsswitch.conf`; the group sources' digest; the package check's two rounds; the `.policy` files' yes-defaults; each allowed helper's digest and link steps; the rules verdict bound to D and M; and the rewrite of the policy part alone under the pairing's lock, with the record of the pass and the pending markers; and, since vettid/vettid-agent#230, a policy part that can be clear, with each condition tested, and the agent's own build recorded in it (§11.4 "When the policy part is clear"); and, since vettid/vettid-agent#231, an allowed helper that is absent recorded as `absent` (§11.4 "A helper that isn't there"; the run start's comparison is built in part, vettid/vettid-agent#239, 0.1.29: not yet D and M or the helpers' files). The snapd exception is withdrawn (§11.4, 0.1.26). The exception for a kept authorization is built (§11.4, vettid/vettid-agent#234). The checker can answer clear; the helper then makes its own scan, and an answer still clear after it becomes `external:policycheck`, so every production run is refused for now (§11.4). `external:policycheck` is that hold on the helper's side, a build hold, gone when the list in §11.4 "Before `external:policycheck` is lifted" is done, not when the `admin.json` half alone lands. The service-manager subject's hop (C7g2a, vettid/vettid-agent#226) is built, and the checker oneshot calls it as one more subject of its pass (C7g2b1, vettid/vettid-agent#228; §11.4 "C7h", 0.1.20; the added time measured); the design of the run-start comparison and of the helper's act on "not checked" is there too; what must be in before `external:policycheck` is lifted, in order, is that list. The group sources' check (§11.4) is not wired yet: the run-start comparison of its digest comes with C7h, and `install`'s and the elevated `status`'s use of it with C7g1's second PR. The policy check's watches as one path unit for each watched path, the rerun of a pass when what it read changed while it ran, and the timer's repeat after 24 hours of running time (§2, §11.4; 0.1.21) are the code of vettid/vettid-agent#229 and are the second item of that list. One polkit question for each kind of subject instead of each subject (§11.4, 0.1.24) is built in vettid/vettid-agent#236 (0.1.26)
version: 0.1.31
date: 2027-01-02
owner: Al Liebl (Mesmer)
component: vettid-agent (the agent connector): the separate-account mode on Linux (AGENT-PLAN A5.6)
related:
  - AGENT-LINUX-CHECKER.md (0.1.18), the checker oneshot's design note
  (§11.4)
  - AGENT-SEPARATE-ACCOUNT.md (0.1.19) §2, §3, §4, §5, §6, §8
  - AGENT-PLAN.md (0.1.41) AG3, AG14, §4.2, §4.7, §4.9, A3.10a, A3.10d, A5.6, §11
  - VAULT-MESSAGING.md (0.100.20) §10.11 "Files handed in and out"
changelog:
  - 0.1.31: 2027-01-02, with vettid/vettid-agent#244: §11.4 "How the
    package records are read": what the before-and-after comparison of
    the rpm database's files cannot see, and why that is harmless.
  - 0.1.30: 2027-01-02, beside AGENT-LINUX-CHECKER 0.1.18: §11.4 "Who
    tries again", built by vettid/vettid-agent#242: the minute between
    two requests also holds when the first request's time has restarted.
  - 0.1.29: 2027-01-01, erratum, with vettid/vettid-agent#239 (chosen;
    not in the spec): §11.4 "C7h", point 2, "How the run start reads the
    part": the first part of the run start's comparison is built (the
    part read through one descriptor, at most two views of the marker,
    the record and the part, with a last look after the live reads; an
    unknown boot refused; the ten `external:part_*` codes and their
    order; one time budget with the helper's own scan). §4 "The
    accounts check": `/etc/passwd` and `/etc/group` must be regular files,
    not links, wherever the connector reads them. D and M and the
    allowed helper programs' files are not compared yet. "Before
    `external:policycheck` is lifted", item 7: built in part.
  - 0.1.28: 2027-01-01, erratum (measured; nothing new is built): §11.4
    "C7h", point 2: the time of the helper's own reading of polkit's
    folders, measured on seven desktops (at most 8.6 ms, against
    the run start's 10 s), so D and M are compared in full at each run's
    start. "C7h" and "Before `external:policycheck` is lifted", item 3:
    the pass with the service-manager subject, asking by kind, measured on
    Fedora 44, Fedora 45 and Ubuntu 26.04 (p99 at most 12.2 s, against the
    pass's 20 s), beside the figures calculated for the earlier pass;
    item 3 is done.
  - 0.1.27: 2027-01-01, erratum, with vettid/vettid-agent#237 (chosen;
    not in the spec): §5 "The TPM check": systemd 252 and 253, the
    minimum of §1, print no `libraries` line, which made every install
    stop there; on those versions the missing line now means unknown,
    and any sign of a TPM needs a trial seal that succeeds, else
    `install` and `pair` stop. The trial seal is made with the TPM alone,
    after the confirmation.
  - 0.1.26: 2027-01-01, erratum, with vettid/vettid-agent#236: §11.4
    "One polkit question for each kind of subject": a session that is
    gone when its `Seat` is read is the sessions changing (the repeat of
    point 4), not `checker:logind`; an uncertain subject keeps its
    session id for the second reading; a two-step implication with a
    kept authorization held by a subject that isn't its kind's
    representative is clear by kind and an administrator asking every
    subject (point 6 and "A limit, on the side of refusing"); what a
    subject that dies takes with it, a failing second key reading and
    a slow rules scan, said; only the no-session and manager subjects
    dying make a try not checked, a session's subject dying drops the
    try; a user gone at a key reading is the sessions changing too; the
    manager subject's `Display` that can't be read loses that subject
    alone, with `checker:logind`. The snapd exception is withdrawn (the
    owner's choice, GC #39516): a `.policy` file snapd wrote counts as
    one no package owns, and the measurement is in §13. The status
    lines: the kept authorization's exception is built (#234), and one
    question for each kind is built in #236. AGENT-LINUX-CHECKER 0.1.16
    beside it.
  - 0.1.25: 2027-01-01, erratum, with vettid/vettid-agent#231 (merged) and #234
    (chosen; not in the spec): §11.4 "A kept authorization" gains its
    exception: a kept authorization whose plain yes would refuse the
    member, and that no implied grant lifts, is judged as the yes that
    another action granted to the same subject, of the same kind, with
    no temporary id, implies for it (polkitd looks at its kept
    authorizations before it follows an implication), not checked where
    such an implier's answer is missing or an error, and reported
    otherwise; one level, with the limit said; designed, its code is
    #234, not merged; §11.1 "Reported, not counted" points to it. §11.4
    "A helper that isn't there": its record is built (#231); the record
    stands under the first component that is not there, several helpers
    may share it, and the run start (item 7, not built) walks the path
    again. §13: a kept authorization on a session subject is measured
    on Fedora 44 (§11.4), the other distributions at `install`.
    §11.4's "If that write fails too": a pairing folder without
    its lock file keeps every pass unended, and `install` is what makes
    the file; its test comes with `install` on Linux (a new item 6 of
    "Before `external:policycheck` is lifted"; the item after it is now
    7). §11.6: an active or local session's result changing when the
    member leaves it, the other direction of the inactive one. The
    status lines: an absent helper's record is built; the kept
    authorization's exception and the snapd exception are not (0.1.26:
    the snapd exception is withdrawn).
  - 0.1.24: 2026-12-31, erratum (design only; nothing new is built):
    §11.4 "One polkit question for each kind of subject" (chosen; not
    in the spec): the checker asks polkitd once for each kind of
    subject and gives every subject of the kind its representative's
    answers, only where no rules file can reach the process. The kind is
    the triple (uid, local, active) read directly, never the built
    `Kind`; a subject whose key is not certain is asked itself, belongs
    to no kind and is judged as `Either`, and a logind property that
    can't be read is `checker:logind`; what the scan lets through (group
    tests, the grant form of `system_unit`, four files that read it) and
    why by kind is right there; one repeat shared with `sameSessions`
    (3 attempts, `checker:logind_changed`, one deadline); a dropped
    try's administrator leaves a later clear try not checked
    (`checker:logind_changed`), its not-checked codes are discarded,
    and a policy change still discards everything; kept authorizations
    from polkit's source on 127 and 125 with the guard (an answer with a
    temporary id, and an action that gates another, are asked of every
    subject) and the one cost that remains; the answers compared (0
    differences) and the times, with the extra questions, measured on
    Fedora 44, Ubuntu 26.04 and AlmaLinux 10.3 (the last two times from
    an earlier build); Fedora's cost is pkla-compat's spawn for each
    question, and `status` might name the package (open, for the
    owner). With the 20 s budget today's 5-session pass on Fedora ends
    not checked in all 5 passes; by kind completes in all 5. The
    sentence on a change of the member's sessions in the checker's
    design points to it.
  - 0.1.23: 2026-12-31, erratum, with vettid/vettid-agent#230: §11.4
    "When the policy part is clear" (new; chosen; not in the spec): the
    eight conditions for a clear policy part (a completed scan of the
    rules stands with whatever verdict it has; no rules file can reach
    the process), that a part that fails one is not checked and names
    why, the stamps a clear part holds, and that the format refuses a
    clear part whose rules verdict and reason aren't on a closed list,
    with no build or
    without both stamps; the `build` field (at most 128 printable ASCII
    bytes, `<version>/<commit>` with `/devstack`; none for an unknown
    commit or a modified tree, so the part is not clear; named only in
    the parts that come through the package check; compared between the
    two package rounds; an old file replaced once); the five codes
    `policycheck:rules`, `policycheck:scan`, `policycheck:digests`,
    `policycheck:stamp` and `policycheck:build` and when each is
    written. The seed is gone: the
    policy part is no longer seeded with `external:policycheck`, and
    0.1.22's "as the build stands" sentences about the seed and about
    `policycheck:manager_unbuilt` are withdrawn (the constant is gone
    from the code). The status line: a clear policy part and the
    agent's build are built, and so is the record of rule reach; absent
    helpers and the snapd exception are not. "Before
    `external:policycheck` is lifted": item 4 is built in part, and a
    new item 5, open, for the rules scan over the six desktops (a
    completed `undecided` is recorded as it is and the part is clear; a
    test is left); the item after it is now 6.
  - 0.1.22: 2026-12-31, erratum, so that the text says what
    vettid/vettid-agent builds on main (#229 and earlier; no new design
    except the absent helper): the status line and "Not built" at the
    front of §11.4 list the `admin.json` half as built (D and M, the
    boot stamps, the subgid and `nsswitch.conf` digests and scan, the
    group sources' digest, the package check's two rounds, the
    `.policy` yes-defaults, each helper's digest and link steps, the
    rules verdict bound to D and M, the policy part rewritten alone
    under the lock with the record and the markers) and name what
    remains for later cards (a clear policy part is unreachable, the
    agent's build, rule reach, absent helpers, the snapd exception).
    `external:policycheck` is seeded into every policy part by the
    build, so `admin.json` is only admin or not checked until the seed
    goes; `policycheck:manager_unbuilt` stays in the code until a card
    removes it; the service-manager subject is the checker oneshot's,
    built in #228, so item 1 of "Before `external:policycheck` is
    lifted" is done and C7h's points 1, 3 and 4 are built; the subgid
    overlap check is built but nothing reads `admin.json` in
    production; the policy part's rule reach is not built. **An
    allowed helper that is absent gets a record that says `absent`**
    (chosen; not in the spec; not built): recorded absent and still
    absent is unchanged, recorded absent and now there is a change, no
    record is "not checked". Arch is not measured for the pass's time.
  - 0.1.21: 2026-12-31, erratum, beside the code of
    vettid/vettid-agent#229: §2: the policy check's one path
    unit, `vettid-policycheck.path`, becomes the template
    `vettid-policycheck-watch@.path` with one instance for each watched
    path, named by `systemd-escape --path` (chosen; not in the spec).
    Why, measured on Ubuntu 26.04 (systemd 259), AlmaLinux 10.3 (257)
    and Fedora 45 (262): in one unit a `PathChanged=` on a missing path
    hid changes to existing watched files (a rename over `/etc/subgid`,
    an in-place write to it, `sed -i` on `/etc/nsswitch.conf`, a
    rename over a helper); an instance for each path saw every one on
    all three, and after 300 `update-alternatives --set` and 1000 link
    renames none of 44 was inactive. What every `install` (Linux has no `install
    --upgrade`) and the last uninstall do with the instances; the
    elevated `status` names each watch unit that is not active or not
    enabled, with the recovery. The timer gains `OnUnitActiveSec=24h`,
    a net under the watches after 24 hours of running time, with no `RandomizedDelaySec=` (chosen; measured: it
    delays `OnBootSec=` as well, up to its length), and `install`
    starts it. §11.4 "What the watches don't see": the known fault of
    the one unit is replaced by "What the split fixed", as measured.
    "Limits of the pass": a run's results are worked out first and
    written only if nothing the pass read has changed, a run that saw
    a change writes nothing and stays open, at most two reruns within
    the one deadline, each needing 30 seconds left (chosen), then
    "not checked" with `policycheck:read_changed` and the pending
    marker kept, its member text proposed; one lock allowance and one
    late end for the whole pass (660 seconds at most, 60 under
    `TimeoutStartSec=720`); what is compared and what stays out (a
    change after the last comparison, a change made and undone around
    a read, a file over 8 MiB compared by its metadata, answers of
    `getent` and netgroups, what child processes read, the manager
    subject's live state). "Linked action files": the
    `/etc/alternatives` link counts as watched only if the
    etc-alternatives instance is enabled and the template has
    `PathChanged=%f`. "Before `external:policycheck` is lifted": item 2
    is done in vettid/vettid-agent#229.
  - 0.1.20: 2026-12-31, erratum (design only; nothing new is built):
    §11.4 "C7h" (chosen; not in the spec): the checker oneshot asks the
    member's service-manager subject through the hop, as one more
    subject of each pass, so that it is asked afresh for every run's
    request. Measured with the real checker as root: one more subject
    is about 490 questions and about 0.6 s a pass on Fedora 45 and
    Ubuntu 26.04 (AGENT-LINUX-CHECKER 0.1.10, §4); the figure for a
    Fedora 44 desktop is calculated, not measured. Gone with it: the
    policy-check oneshot's question to this subject, its code
    `policycheck:manager_unbuilt` and the exempt case of "Who tries
    again", the step that stored its answer in `admin.json` (C7g2b2),
    the stored kind and group set and their comparison at a run's
    start, the `.pkla` digest, and the two ways to the bus (a second
    root program, or a change to the policy-check oneshot's hardening),
    since the checker oneshot reaches the bus as it is. What the
    checker answers when the subject can't be asked (no manager
    running: not asked, not refused; a hop that fails, or a changed
    confirmation: "not checked" with `checker:hop_subject`; a manager
    that starts, stops or restarts during the pass, or is in a state
    other than `active`, `inactive` and `failed`, such as `reloading`:
    "not checked"); `install` leaves the subject to the first run, and
    the elevated `status` starts no hop and puts a request to the
    checker oneshot. How the waiting process is found without a reply from the
    hop (the checker names the unit, root polls its `cgroup.procs` and
    needs exactly one pid; no descriptor is passed with the hop's
    start; measured on Fedora 45 and AlmaLinux 10.3, enforcing, with
    the measured hosts named); what the checker's unit needs for it;
    what each run's start compares of the stored policy part (D and M,
    where `boot_id` decides whether M is compared, the subgid scan, the
    group sources, the allowed helpers' files and the agent's build);
    when each confirmation of the waiting process is made (before this
    subject's first question and after its last, in each round, and a
    repeated round starts a new hop); a checker that ends from outside is
    refused as a timeout, and nothing is stored; what the hop does
    without the pipe when its checker is killed; the pidfd checks to
    rerun from the checker's unit; and what must be in before
    `external:policycheck` is lifted, in order, the list in "Before
    `external:policycheck` is lifted". "Open: the caller" is now "The
    caller", closed.
  - 0.1.19: 2026-12-31, erratum, as the service-manager subject's hop
    was built (vettid/vettid-agent#226): §11.4: what "active" means for
    `user@<uid>.service`, a queued start, the time bounds, what the
    hop's answer says and doesn't, the hop unit's limits, that nothing
    is killed, and the caller that can't start it yet (open)
  - 0.1.18: 2026-12-30, erratum, as `pkg_locked`'s detail was built
    (vettid/vettid-agent card #37349): §11.4: `pkg_locked` names in
    `detail` the lock file that was seen held, only if it is one of the
    five fixed paths (dpkg's two, rpm's two, pacman's one); the
    records changing during the read, a clock that can't be read, and a
    lock whose path is not one of them, give no detail; the lock file is
    withheld whenever the rule-reach code is present; whoever shows the
    sentence checks the list. The member's sentence becomes "The package
    database was locked (`<file>`)" and, without a file, "couldn't be
    checked", for the owner's approval. It is no longer deferred.
  - 0.1.17: 2026-12-29, erratum, from the policy check's links
    (vettid/vettid-agent card #36816): §2: `vettid-policycheck.path`
    also watches `/etc/alternatives`, always, and has no watch on link
    targets elsewhere. §11.4 "Linked action files": a linked `.policy`
    file counts only if every step lies directly in a watched folder,
    with the one allowed alternatives step, whose missing package
    owner is not held against it; otherwise `pkg_link_outside`, with
    the first outside place in `detail`. This is how FirewallD's file
    is laid out on Debian and Ubuntu. No `rules.d` folder, no `..`
    after a name in a target, and a walk stopped at a missing place
    must stop where the targets say. A file that is outside but holds
    no "yes" is skipped as before; D covers it. "What the watches don't see": a
    replaced parent folder, a later mount, a retargeted link to a
    helper, and the one unit's fault with a watch on a missing path
    (measured), fixed by splitting the unit next. A burst doesn't stop
    the unit (measured). Before `external:policycheck` is lifted: the
    split, an automated root test of the watches in CI, and C7h (the
    list is now the one in §11.4 "Before `external:policycheck` is
    lifted").
  - 0.1.16: 2026-12-29, erratum, as the policy check's pass was built
    (vettid/vettid-agent#222): §11.2 "Failures": a sudo that warns it
    can't resolve the machine's own name has the code `sudo:own_name`
    and a member text (not at `cvtsudoers`, which never prints it). §9:
    a failed kill of a cgroup that is gone doesn't set the unkillable
    mark; what "gone" means; the log line's `result` words
    (vettid/vettid-agent#224). §11.4: what the pass does when the pairings'
    folder or a pairing's path can't be read, a full disk with a lock
    held to the end, and the lock allowance; the limits of the pass,
    one of them measured; `pkg_locked` naming the lock file in
    `detail` is deferred. The record's rule (a missing `last-pass`
    counts as a marker for every pairing, whatever the boot, and only a
    pass lifts it; at a pass's start an ended record gets the new start
    and every other one is removed; a failed listing removes the
    record) replaces the earlier text on a record that ended or none;
    what the run-start comparison doesn't cover; "none starves" says
    what it still means; a live pairing with no `lock` stays "not
    checked"; the `admin.json` of a skipped pairing or a changed member
    with no marker on disk is removed.
  - 0.1.15: 2026-12-29, erratum: §11.4 "Group sources": every refusal
    of the group sources has its own code, `groups_source` (the
    subgid scan's is `subgid_groups_source`), with the source and path
    in `detail`; `groups_db` keeps only its old meaning, the account's
    or root's groups that couldn't be read. How `nsswitch.conf` is
    parsed, as glibc does it where it matters and otherwise by
    refusing; what a listed service in `/run/systemd/userdb/` must be;
    a differential test against glibc; §13. Not wired yet: the
    run-start comparison of the group sources' digest comes with C7h,
    and `install`'s and the elevated `status`'s use of it with C7g1's
    second PR. The three `nsswitch.conf` lines are read by a closed
    list of forms, which replaces the separate rules for `files`,
    actions and `passwd:`. The units' `/run/systemd` is an empty
    read-only tmpfs with only what is needed bound back (§2, §6),
    since
    hiding a socket node there fails the unit's start under SELinux
    enforcing; the group sources read the userdb folder through a view
    for the run helper (§11.4); a release line for SELinux (§11.3). A
    view that is given is judged first; the refusal comes before any
    digest; the helper copies the resolver's two files into a folder of
    its own before each run start, so no restart is needed (§6);
    `notify` is
    no longer bound.
  - 0.1.14: 2026-12-29, erratum: §11.4
    "How the package records are read": a policy-check pass has an
    overall deadline of 10 minutes, reaching every part; running out
    writes "not checked" (`policycheck:deadline`) with 60 seconds of its
    own; what stands if that write fails, for what the digests cover;
    the helper requests a new run whenever the policy part reads "not
    checked" (once a minute for five minutes, then once in ten), except
    for `policycheck:manager_unbuilt`; the pairings, `policycheck:config`
    and no write into a pairing being uninstalled; §2's unit row:
    `CAP_CHOWN`, rpm's folders writable, `AF_UNIX`,
    `TimeoutStartSec=720`. The same version, a later round: one time
    budget for the pass (one lock wait of five minutes in all, each
    pairing written as soon as its parts are done, one end for the late
    writes); what an old clear stands for, as two lists, and a pending
    marker; uninstall renames a pairing's folder before the pass can
    touch it; when a request is made and the three conditions of its
    schedule; the unit's capabilities, address families and rpm's
    folders in full; the texts of `pkg_locked`, `policycheck:deadline`
    and `policycheck:config`, and what `external:policycheck` and
    `policycheck:manager_unbuilt` are; the units are named
    `vettid-policycheck.*` (as the code names them; the old name
    `vettid-agent-polkitcheck.*` is also the name of a pairing
    `polkitcheck`'s units); the boot pass is started by a timer, so that
    nothing waits for it; which uses of `subject.system_unit` pass the
    reach question and why `subject.no_new_privileges` never does; the
    group sources the three group scans accept (§11.4, "Group
    sources"); the pending marker and the time of the last pass kept
    under `/var/lib/vettid-policycheck`; the tests in §13. A further
    round: `passwd:` and nscd in the group sources; the pass's record,
    which makes a pass that dies before its first write count as a
    marker; uninstall's rename after a good wipe and seal; which records
    `install` and `status` lift; the ten minutes and the fair order; the
    device and inode of a pairing's folder; the texts of the refusals.
    The last round: a new pass keeps the trace of one that died; which
    records a policy part lifts; what happens when nothing can be
    written; the group sources' digest covers what decides, not a
    listing; where the order's time is kept.
  - 0.1.13: 2026-12-29 (the lead's calls, GC #36695, #36698 and
    #36719): §11.4 "Rules that reach the process": every process
    subject's clear answer is "not checked" unless every rules file is
    our own, listed for that property, or parsed to its end by the
    scan's strict grammar (five group reasons alone don't refuse); a
    result of its own per file; who scans; the file and line in
    `detail`; names with `.` or `#` refused, the rest a limit; what a
    listing vouches for, the seven listed texts read for both, and five
    stock texts listed. The service-manager subject's hop is
    measured, and its program and drop-in checks are dropped (the
    subject's fields can't differ, by polkit's source and runs);
    SELinux's context is needed on Fedora 44, not 45; §11.6's limits;
    §13's systemd 252 sentence corrected.
  - 0.1.12: 2026-12-28, erratum (the lead's call, GC #36490; as
    vettid/vettid-agent's rpm backend builds it): §11.4 "How the package
    records are read": the check reads each package manager's records
    and compares them itself, never `dpkg --verify` or `rpm -V`; the rpm
    paragraph (owner and records by full name, environment, `FILESTATES`,
    digest algorithms, `%verify(not size)`, `%config`, link targets, the
    merged `/usr`, the transaction lock); FirewallD's `.policy` is a
    `%ghost` path its install makes a link. After the reviews: names
    and link targets read raw (no `:json`, which rpm 4.19 lacks), the
    lock probed for a read lock, the working folder `/`, the database
    files' owners and modes, `LONGFILESIZES`, `Provides` and uninstalled
    files, what `rpm -q` writes as root, the limits; §11.4's answer holds
    for the records as read; §11.5 no longer names `dpkg --verify` and
    `rpm -V`; §1 names the measured rpm versions.
  - 0.1.11: 2026-12-20, erratum with AGENT-SEPARATE-ACCOUNT 0.1.19
    (owner, GC #31516): §4 "Logs" points to the one log event that may
    also carry a run's request id, slot and process count.
  - 0.1.10: 2026-12-19, erratum (as vettid/vettid-agent#158, #159 and
    #160 built it; owner decisions GC #30863, #31009 and #31182). §11.4
    "Groups": a thread is the member's when any of its four uids is; a
    root-uid thread must hold exactly the member's or root's set (the
    `su` to another ordinary account stays a known false refusal); the
    checker accepts a strict subset for a non-root thread in the first
    namespace only when the scan of polkit's rules says `None`, read
    between its two digest readings, with the limit that the proof
    covers polkit's rules only; the helper's scan stays exact until
    #31182's recorded verdict is built (design). §11.4 "What the
    checker's design must meet": the helper's own scan (C6b), the
    manager's pid and start time in a clear result, the probe-thread
    skip, a late scan as `checker:budget`. The built list and the hold
    text are brought up to date (C4, C5 and C7a's units as installer
    functions `install` doesn't call yet); the scan of polkit's rules
    and its three verdicts are described; as built, subgid gids are not
    yet accepted (design until the overlap check lands); `(sd-pam)` must
    be the manager's oldest child; §11.6's limit on grants on absence
    names the subset rule; §13 lists the new tests.
  - 0.1.9: 2026-12-19, erratum (as vettid/vettid-agent#141 built it, merged
    as e1041cf, the checker's part C3; AGENT-LINUX-CHECKER 0.1.2 beside
    it, which has the details). §6: the identity check `lstat`s and never
    follows or opens a path, and an `lstat` error other than "gone" is a
    doubt, not an absence; a lost watcher refuses runs and ends the
    running ones; after a path showed through the helper exits once its
    connection has closed **whether or not a slot is clean** (0.1.7 said
    "once both slots are clean"), and **exits 1** when a run it ended at
    once can't be shown to have ended; the next helper keeps a slot out
    of use only if its own cleanup fails again. §7: a second `admin` after
    `go` when the last check refuses without a latch, `exited` with the
    signal `KILL` between `error hidden_path` and `ended`. §9: "A run
    ended at once": `cgroup.kill`, then, if that fails, a kill of each
    process of `cgroup.procs` through a pidfd after its cgroup is
    confirmed; two cases of a run that can't be shown to have ended; the
    helper's unkillable mark, which also makes the other slot's run
    unclean. Status: the helper's side of C3 is built; **install's writing
    of `varlink.json` and of the unit's Varlink hidden list is not, so
    today no Varlink socket is hidden or judged**.
  - 0.1.8: 2026-12-18, erratum (as vettid/vettid-agent#139 built it, merged
    as 80ff9dd), beside AGENT-LINUX-CHECKER 0.1.1, which has the figures
    and the details. §11.5: 0.1.7 said a member "that controls" the
    no-session subject "can change nothing polkit answers about that
    pid". That was wrong: the member can move it into its user manager's
    cgroup. As built, the child's cgroup path must equal the checker's own
    when it is ready and after the questions, else that child's answers
    are discarded (`checker:nosession`; an admin answer from another
    subject still decides); two checks at the ends, not confinement.
    §11.4: the wait is 22 seconds and the pass's budget 20, the owner's
    choice (GC #30363); the places that said "a few seconds" point to the
    note's §4 (the owner's own words, GC #29775, are quoted as they
    were). **The checker never answers clear yet** (the pass's
    `checker:groups_unchecked`, the helper's `external:policycheck`), so
    no production run can start for now; the status lines now say what
    is built (C1 #136, C2 #139; part 3b #126 merged as 7dbf346).
  - 0.1.7: 2026-12-18, erratum (card GC #15760, the lead's call a, GC
    #29873), beside AGENT-LINUX-CHECKER 0.1.0, which is the checker's
    design note owed by §11.4. §6: a path hidden by
    `InaccessiblePaths=` shows through once its daemon makes it again
    (measured on Ubuntu 24.04 and 26.04: `/run/systemd/private` after
    `systemctl daemon-reexec`, root's and 0700; on 24.04 the resolver's
    Varlink socket after a restart of `systemd-resolved`). So the helper
    checks each hidden path's identity (its device and inode, those of
    the empty node) before each run start and each proxy opening and on
    an `inotify` event; a path that exists and is not an empty node
    refuses as "not checked", ends the running runs at once, and the
    helper closes its
    connection once both slots are clean, so the next connection's helper
    hides it again. Hiding `/run/systemd/private` through its folder
    instead isn't possible, since `/run/systemd` holds what runs need.
    §2: the policy-check unit gets what AGENT-LINUX-CHECKER §3.6 adds,
    and the checker's row names that note. §11.4: "Owed, not built" (since 0.1.8 "Set in the checker's design note")
    points at it.
  - 0.1.6: 2026-12-17, erratum (what was decided and built in the A5.6
    parts since 0.1.5, vettid/vettid-agent#121, #123 and #125, and the
    open #126; cards GC #15760), with AGENT-PLAN 0.1.38 and
    AGENT-SEPARATE-ACCOUNT 0.1.16 (version cites only). §6: the
    helper's unit has `StartLimitIntervalSec=60` and
    `StartLimitBurst=30` and its socket `TriggerLimitIntervalSec=60`
    and `TriggerLimitBurst=30` (the limits count activations, not runs;
    the socket's own default is looser; recovery is `reset-failed` on
    both the socket and the service, then a restart of the socket; after
    a trigger-limit hit, first waiting out the 60 seconds, then doing
    those steps and checking that a connection succeeds), and a limit hit is a
    plain refusal with `status` naming it (GC #29357, #29427);
    `ReadOnlyPaths=-/run/lock` (GC #29357);
    `InaccessiblePaths=-/run/dbus -/run/systemd/private` (GC #29427),
    which hides D-Bus and systemd's private socket only; the code PR
    also hides, by interface, every Varlink socket under `/run/systemd` a
    runner can reach that serves any interface outside exactly `io.systemd`,
    `io.systemd.service`, `org.varlink.service`, `io.systemd.UserDatabase`
    and `io.systemd.Resolve` (so `userdb`'s `DynamicUser` and
    `resolve/io.systemd.Resolve.Monitor` are hidden; any other reachable
    socket that can't answer is hidden, the journal's and `notify`
    excepted by path), tests a transient unit through each
    socket left, and covers a socket that appears after the helper
    starts (chosen). §1 and §7: the helper's file walk
    is per element with `openat`, not `openat2`, which
    `RestrictSUIDSGID=yes` blocks, with the guarantees listed and the
    `st_dev` limit said (GC #29356, #29357). §9 step 5: the premise "a
    member can't linger" was false: systemd's polkit action
    `org.freedesktop.login1.set-self-linger` is `allow_any=yes`
    (checked on systemd 262.2); what keeps a runner from lingering is
    the hidden bus, with step 5's check as the backstop (GC #29427).
    §9 step 2: a `/proc` scan with pidfd kills by the helper instead of
    `kill(-1)`, and the key sweeper only when no process is left (GC
    #29427); step 3 as merged. §11.3, §11.4, §11.5 and §11.6: the run
    helper never uses the bus; polkitd and logind are asked by a
    checker oneshot, apart from the shared policy-check oneshot and
    started without `StartUnit` (the lead's option c, GC #29458); the
    held-groups scan stays in the helper; **the run waits for the
    check (the owner's decision, GC #29775: the run waits a few seconds
    for the check, then refuses as "not checked")**: at each run start
    and each proxy opening the helper requests a check and waits for
    the result made for that request, and uses it only if it was made
    for that request, this pairing's member and this boot, under a
    policy polkitd has loaded; on a timeout it refuses as "not checked"
    (try again); no run is refused for being first, and the checker's
    result is never reused (the per-run check, the bound of the wait, the request
    and its id, and the load signal are the lead's choices, owed to the
    checker's design note, reviewed before its code; chosen); the
    checker's files, unit names and request mechanism are owed to the
    same note (all chosen); the checker asks logind itself whether the member has sessions and,
    if there are none, asks polkit about the no-session subject only, as
    before; only when logind can't answer is it "not checked"; a session
    change during a check discards that answer (no cross-run
    comparison). §11.1: an empty password counts from `/etc/passwd`
    whenever that field is empty, since `pam_unix` reads `shadow` only
    when the field is `x` or `##<own name>` (a finding on #126, written
    as the rule, not as built). §11.5: the ticket drop removes the
    uid's file always (sudo since 1.9.15, sudo-rs), also when the name
    lookup fails, and the name's file only when the name isn't all
    digits (sudo's NEWS 1.9.15; #126 round 2, written as the rule, not
    as built). Earlier calls: §2, the connector's group `vettid-c-<h>`
    has no listed member and is no other user's primary group (GC
    #29264), and the one configuration file has no second
    `<n>.run.json` (chosen; the Windows mode's has one, GC #29120); §7,
    a timed-out run's output files aren't copied back (GC #29118, call
    c; the notice is owed). §13 and §5: uninstall's order (lock, stop,
    end the runners' processes, the sweeper, then `forget`'s steps), the
    overwrite and removal of `data-key.cred` on any failed seal, the
    actual key outcome in its message, and leaving a folder it can't
    remove are the lead's choices (a folder left non-empty after a good
    wipe also keeps the connector's account and group, named for removal
    by hand); **only the stop before removing
    anything else on a failed `state-wipe` is the owner's a (GC #29750:
    "stop, remove nothing, say why (the key is already replaced)"), with
    the lead's exceptions before that stop: the sweeper, and removing
    `data-key.cred` when the seal failed**; Linux has no
    `--keys-overwrite`; not built yet (A5.6 part 5). §5: `forget` starts
    the socket only after a good wipe and a durable seal, as merged.
    §12 lists 0.1.6's chosen items. `related:` cites VAULT-MESSAGING
    0.100.16. The front matter's `status:` lists what is built.
  - 0.1.5: 2026-11-23 (the owner's decision, GC #16894: "we can't
    block updates", replacing the cancel half of GC #16724). §11.4:
    systemd's four `sysupdate1.cancel-*` actions are no longer recorded
    `yes`: a grant of one refuses like any other administrator's action,
    since a cancel can be repeated, so anything running as the member
    (an agent's runs included) could stop every update, every time, and
    security fixes would never install. The rules file gives them
    `AUTH_ADMIN`. §1, §11.3 and §13: Arch's stock first user is refused
    without the rules file and passes with it, so an Arch member
    installs it. With them (the owner's a, GC #16914): PackageKit's
    `trigger-offline-update` and `trigger-offline-upgrade` leave the
    allowlist and always refuse, since PackageKit's offline `Cancel`
    checks the same actions; the rules file gives them `AUTH_ADMIN` too
    (19 actions), so Debian's stock first user now passes only with it,
    as Ubuntu's and Fedora's do. §11.6: the ordinary desktop controls
    that can also stall updates stay allowed, said as a limit. §11.3:
    `install`'s text for the update actions is owed by AGENT-PLAN. The
    rules file applies to the VettID members it lists, by user name,
    and every other account keeps polkit's defaults (the owner's a, GC
    #16962); §2, §11.3, §11.4, §11.7, §12 and §13 follow
  - 0.1.4: 2026-11-23 (the owner's a, GC #16829). §11.4: outside the
    first user namespace a process may also hold gids inside the
    member's own `/etc/subgid` ranges (a rootless container whose image
    gives root supplementary groups), which rests on the overlap check:
    a range holding a real group stays "could not check polkit". §11.6
    and §13 follow; the rootless Alpine container measured again, now
    a pass
  - 0.1.3: 2026-11-22, erratum (cards GC #16419 and #16565, the lead's
    calls #16589, #16598 and #16601). §11.4 measured on stock desktops
    with a probe (Ubuntu 24.04 and 26.04, Fedora 44 Workstation, Debian
    12 and 13 with GNOME; §13): polkitd is asked about processes only,
    never a `unix-session` subject (polkitd 124 and 127 abort on one);
    a session through one of the member's processes in it, never its
    leader; `manager`-class sessions skipped; the kind of subject
    worked out as polkitd's logind backend does (a seat makes a session
    local, the user's state makes it active), and the helper's
    no-session subject compared with `allow_any`; implied grants judged
    by the implying grant, one level, for the first case only (an
    always-refusing action stays refused); a grant over a default of `no`
    counts as one over `auth_admin*`; each subject's held groups
    compared with the group database, for every process of the
    member's; a unit of the member's service manager asked as a
    subject; on polkit 124 and later every subject sent as a root-opened
    pidfd, so rules' `system_unit` and `no_new_privileges` are seen;
    polkit's version from `BackendVersion`, 122 the floor; a grant over
    `auth_self*` counts too; gvfs's admin helper allowlisted
    while file operations still ask for an administrator;
    update-notifier's lock check, mutter's backlight helper and
    GNOME's Debian keyboard action with its helper, libmalcontent's
    three read-only actions allowlisted, and gnome-software's two key
    tests allowed by action id (their defaults still counting); dnf5daemon's install and key actions always
    refuse and join the rules file; three systemd v259 `yes` defaults
    recorded, per kind of subject, and `machine1.register-machine`'s;
    dnf5daemon's other actions refuse; the rules file returns
    `AUTH_ADMIN` (GC #16676); an `exec.path` action allowed by its id
    with its own program and recorded `exec.argv1`; every allowed helper program held to the
    package check. fwupd's `OnlyTrusted` read from every configuration
    file fwupd reads, and `nsswitch.conf`'s `sudoers` line as sudo reads
    it. How the package records are read: the manager that owns polkitd,
    links and their targets, the cases with no record or more than one
    owner. §1, §11.4 and §12: pacman supported for the package check
    (`pacman -Qqo`, the `mtree` digests, pacman's lock file); xbps, apk
    and portage not until measured, NixOS by its own design; no mode
    without the package check. §11.5 follows; §13 records the
    measurements and their tests, a stale pacman lock file "not
    checked", moves Debian's printer grant and the systemd v259 defaults
    out of what the `install` PR measures, and FirewallD's grants on a
    Fedora Workstation install into it. §2, §11.1 and §11.6 follow
    (the measurements of kind and locality: GC #16634; the review: GC
    #16676). Arch (GC #16724): mutter's backlight helper and gvfsd-admin
    allowed at Arch's `/usr/lib` path too, under the same conditions;
    systemd v261's four `sysupdate1.cancel-*` `yes` defaults recorded
    (the policy file byte for byte the same at the `v261` and `v262.2`
    tags); polkit 128 measured, and Arch's row in §13.
    The first user namespace read from a process's `uid_map` and
    `gid_map`; the subgid scan only in `install`, the elevated `status`
    and the oneshot, through `getent`, its result kept until
    `/etc/subgid` or `nsswitch.conf` changes; the settings daemon's
    helpers named; pacman's `mtree` paths and duplicate entries; a
    rootless Alpine container measured (it makes polkit "could not
    check"); a process the checker can't read, or `/proc` mounted with
    a `hidepid` that hides processes from the helper, "could not check";
    `getent` by its fixed path; §11.6's limit widened to every group
    source other than `/etc/group`
  - 0.1.2: 2026-11-22, erratum (VAULT-MESSAGING 0.93.2, AGENT-PLAN
    0.1.21; owner-approved card GC #16477). §7: the connector builds
    `VETTID_IN` and `VETTID_OUT` only for a run with non-empty `inputs`
    or an `output` (VAULT-MESSAGING §10.11 "How a program finds them";
    0.93.1: `inputs: []` is the same as none). This only clarifies.
    Related versions brought up to date.
  - 0.1.1: 2026-11-22 (card #16224). §11 rewritten to the owner's a on
    GC #16214 (replacing a on #15946), a on #16258 and a-a on #16331:
    the member is an administrator only when its account can become
    root without a password, or read or type the keystrokes, or read the
    password hashes or the kernel's memory. `sudo`, `wheel`, `admin`,
    `adm` and `systemd-journal` alone no longer refuse. Counted: the
    refusing groups, uid-0 accounts and empty passwords, sudo rules and
    settings that skip the password for any host, `doas nopass`, PAM
    stacks with a passwordless path, polkit grants of an
    administrator's action (inverted, with a measured allowlist; the
    stock grants the rules file covers, which are Fedora's packages and
    firewall, Ubuntu's printers, PackageKit's offline updates and systemd
    261's update cancels, until it makes them ask; GC #16894 and
    #16914), root services the
    member can command, and inputs it can change. Checked by `install`,
    at every run start and proxy opening in the helper (the `admin` and
    `check` messages, §7) and by the elevated `status` (`admin.json`,
    which also clears a refusal). The helper runs `sudo` as root for
    these checks and nothing else (§6). The caching settings and the
    log-reading groups are reported; what the rule doesn't protect
    against is said plainly; a release gate. The service's own accounts
    keep the stricter list. §2, §3, §7, §12 and §13 follow
  - 0.1.0: 2026-11-21, first draft (card #15760, the lead's call a on
    GC #15918). How A5.6 is built on Linux: names, files and units; the
    channel's Unix-socket end; the connector service; the data key as a
    systemd credential sealed to the TPM 2.0 (and `--no-tpm`); the run
    helper, its protocol and the launcher; a run's cgroup and slot
    cleanup; the Linux side of files in and out; what `member_is_admin`
    means on Linux (owner a, GC #15946, §11). Every "(chosen; not in the
    spec)" item is listed in §12
---

# The separate-account mode on Linux (design note)

## 1. What this note is for

AGENT-SEPARATE-ACCOUNT says what the separate-account mode is, and
AGENT-PLAN A5.6 lists what the Linux half must do and test. Two parts of
A5.6 are reviewed **before any code** (AGENT-PLAN §9 rule 6): the run
helper, the one component that runs as root, and the key sealing, a
key-handling change. This note gives both their design, together with
the parts they touch (the units, the paths, the channel, the launcher's
`cwd` handling of 0.1.17), so that the review sees the whole.

The note decides nothing the specifications decide. Where they are
silent it chooses, marks the choice "(chosen)", and lists it in §12.

**Minimum platform (chosen).**
- **Linux 5.14 or later:** `cgroup.kill` (5.14), `clone3` with
  `CLONE_INTO_CGROUP` (5.7), `faccessat2` (5.8),
  `close_range` with `CLOSE_RANGE_CLOEXEC` (5.11), `SO_PEERGROUPS`
  (4.13). `vm.memfd_noexec` must be below 2, or no run can start
  (AGENT-PLAN §4.9); `install` checks it.
- **Local accounts only** (chosen): the member, and the groups that
  decide §11, must be in `/etc/passwd` and `/etc/group`. The builds
  are static and read no NSS source (LDAP, sssd, systemd-homed), so
  `install` refuses a member it can't find there, and the channel
  refuses a member holding a group it can't name (§11).
- **cgroup v2 only** (the unified hierarchy).
- **`dpkg`, `rpm` or `pacman`** as the package manager: one that records
  each file's owning package and digest (§11.4's policy-file check;
  chosen). xbps, apk and portage are not supported until measured;
  NixOS, whose policy files live in its store, needs its own design.
  There is no mode without the package check.
- **systemd 252 or later:** encrypted credentials came in 250,
  `systemd-creds has-tpm2` in 251, and `--tpm2-public-key=` in 252 (§5).
- **polkit 122 or later, or no polkit:** the measured range is 122 to
  128 (122, 124, 126, 127 and 128; §11.4, §13); with an older polkitd (RHEL 9 and its rebuilds ship
  0.117) every check is "could not check polkit", so the
  separate-account mode refuses there.

`install` checks the kernel, the cgroup hierarchy and systemd's version
itself, and stops with a plain message naming what is missing; it
never judges a system by its name. The distributions measured are
§13's (Ubuntu 24.04 and 26.04, Debian 12 and 13, Fedora 44; Arch for
§11.4's polkit check only); on each of them the member installs §11.4's
rules file, since each stock desktop grants an action it covers (GC
#16894 and #16914); Fedora 38
or later meets these requirements too, except that §11.4's package
check is measured only on rpm 4.19.1.1 (AlmaLinux 10.3, as Fedora 40
has it), 6.0.2 (Fedora 44) and 6.1.0 (Fedora 45): an older rpm isn't
measured. Ubuntu 22.04 (systemd 249) and Fedora 37 (251) do
not.

## 2. Names, files and units

`<n>` is the pairing's name (AGENT-PLAN A3.10a's pattern). `<h>` is the
first 8 hexadecimal digits of the SHA-256 of `<n>` (A3.10a (8)).
`install` refuses a name whose `<h>` collides with an existing user or
group.

| What | Name or path | Owner, mode |
|---|---|---|
| Connector account | system user `vettid-c-<h>`, primary group `vettid-c-<h>` | shell `/usr/sbin/nologin`, home `/nonexistent`, password locked |
| Runner accounts | system users `vettid-r-<h>-1`, `vettid-r-<h>-2`, each with its own primary group | as the connector's |
| Member group (chosen) | group `vettid-m-<h>`, holding only the member | — |
| Program files | `/usr/local/libexec/vettid-agent/vettid-agent` | root, 0755; every folder up the path root-owned with no group or other write |
| Configuration (chosen) | `/etc/vettid-agent/<n>/service.json` | root:`vettid-c-<h>`, 0640, in `/etc/vettid-agent/<n>/` (root, 0755) |
| Sealed data key | `/etc/vettid-agent/<n>/data-key.cred` | root, 0600 |
| The last administrator check (§11.3) | `/etc/vettid-agent/<n>/admin.json` | root:`vettid-c-<h>`, 0640 |
| The elevated commands' lock (chosen) | `/etc/vettid-agent/<n>/lock` | root, 0600 |
| State | `/var/lib/vettid-agent/<n>/` | `vettid-c-<h>`, 0700, in `/var/lib/vettid-agent/` (root, 0755) |
| The helper's userdb view (0.1.15; chosen) | `/run/vettid-runhelper-<n>-view/`, a `RuntimeDirectory=` of the helper's unit (mode 0700, one for each pairing, since systemd removes it when the unit stops), holding `userdb`, a read-only bind of `/run/systemd/userdb` (§11.4 "Group sources") | root, 0700; made by the unit |
| The helper's resolver copy (0.1.15; chosen) | `/run/vettid-runhelper-<n>-copy/`, a second `RuntimeDirectory=` of the helper's unit (one for each pairing), bound read-only at `/run/systemd/resolve`; the helper copies `stub-resolv.conf` and `resolv.conf` into it before each run start (§6) | root, 0700 until the helper sets 0755 at its start; the copies 0644; made by the unit |
| Run root (chosen) | `/var/lib/vettid-agent-run/<n>/`: a tmpfs mounted in the helper's namespace only (§6), never on disk | root, 0711, on an empty mount point `/var/lib/vettid-agent-run/<n>/` (root, 0711) that `install` makes |
| The channel | `/run/vettid-agent/<n>.sock` | `vettid-c-<h>`:`vettid-m-<h>`, 0660, in `/run/vettid-agent/` (root, 0755) |
| The helper's socket (chosen) | `/run/vettid-runhelper/<n>.sock` | root:`vettid-c-<h>`, 0660, in `/run/vettid-runhelper/` (root, 0755) |
| Units | `vettid-agent-<n>.socket`, `vettid-agent-<n>.service`, `vettid-runhelper-<n>.socket`, `vettid-runhelper-<n>.service` | in `/etc/systemd/system/` |
| The rules file (chosen; shared by the pairings, written only on request) | `/etc/polkit-1/rules.d/40-vettid-agent.rules`, written by the elevated `vettid-agent rules-file --write` (§11.4): one list of VettID members, one entry per pairing, and the rule, which applies to the listed members only (the owner's a, GC #16962) | root, 0644; `forget` removes its pairing's entry, and the file once no entry is left |
| The policy check (chosen; shared by every pairing) | the instances of `vettid-policycheck-watch@.path` (0.1.21; one for each watched path, below; `PathChanged=%f` on the `actions` and `rules.d` folders, and `polkitd.conf`, under each of `/etc/polkit-1`, `/run/polkit-1`, `/usr/local/share/polkit-1` and `/usr/share/polkit-1`, the folders polkitd reads, on the allowed helper programs, on `/etc/alternatives`, always (0.1.17, chosen; measured: where it is absent, systemd watches `/etc` but fires only when that path appears), with no watch on link targets elsewhere (§11.4 "Linked action files"), and on `/etc/subgid` and `/etc/nsswitch.conf` for the subgid scan, §11.4, and (0.1.14) on the five userdb folders, `/run/systemd/userdb`, `/var/lib/systemd/home`, `/run/nscd`, `/var/run/nscd`, `/etc/sssd`, `/etc/sssd/conf.d`, `/var/lib/sss/mc` and `/var/lib/sss/pipes` for the group sources, §11.4; systemd watches the nearest existing parent of a folder that is absent). **One unit for each path** (0.1.21; chosen; not in the spec): `vettid-policycheck-watch@.path` is a template (`[Path]` with `PathChanged=%f`, `Unit=vettid-policycheck.service`, `TriggerLimitIntervalSec=2s` and `TriggerLimitBurst=200`, written out; `[Install]` with `WantedBy=paths.target`; no `MakeDirectory=`), and each watched path is an instance named by `systemd-escape --path` of it, as `vettid-policycheck-watch@etc-subgid.path` for `/etc/subgid`. The one unit of 0.1.20 and before, `vettid-policycheck.path` with a `PathChanged=` for each path, is gone. **Why** (measured on Ubuntu 26.04, systemd 259, AlmaLinux 10.3, systemd 257, and Fedora 45, systemd 262): in one unit a `PathChanged=` on a path that doesn't exist stops changes to existing watched files from being seen, when the missing path's nearest existing folder is the folder of those files or one above it. The one unit missed a rename over `/etc/subgid` (Ubuntu and AlmaLinux), an in-place write to it (Ubuntu and AlmaLinux), `sed -i` on `/etc/nsswitch.conf` (all three) and a rename over a helper that is there (AlmaLinux). One instance for each path saw every one of these on all three, including the paths whose escaped names differ from the plain ones. Splitting off only the paths that may be missing is not enough, since which folder a missing path is watched from changes as paths come and go. After 300 `update-alternatives --set` and 1000 renames of links in `/etc/alternatives` no instance was inactive (0 of 44). every `install` (Linux has no `install --upgrade`) writes the template, enables and starts every instance, removes the one unit of earlier builds (stopped, disabled, its file deleted), stops and disables any other instance that an earlier build left and this build's list lacks (only once the new ones run), stops any running pass of the policy-check service, whichever build it is (starting a unit that is activating would join the running process, with the binary and list it started with; chosen; not in the spec), and then starts one pass, so that no change falls between the old watch and the new ones; the last uninstall removes every instance (also one that a past build left in `paths.target.wants`, and, stopped, one that systemd has loaded and `systemctl list-units` shows) and the template. The elevated `status` names each watch unit that is not active (an instance, `vettid-policycheck-req.path` or the timer), with the recovery, `systemctl reset-failed '<unit>'; systemctl start '<unit>'`, the name in single quotes (a name made by `systemd-escape --path` holds backslashes that a shell drops; the first command may fail for a unit that isn't loaded, which is harmless), and then `systemctl start vettid-policycheck.service`, since a change made while a watch was down started no check; and each that is not enabled, with `systemctl enable`. A lookup that fails is said, and the others still run; so is a template's file that can't be looked at (AGENT-LINUX-CHECKER §3.5). The service, started by the instances, the request watch and the timer, is `vettid-policycheck.service` (`Type=oneshot`, root, the helper's hardening, `After=nss-user-lookup.target sssd.service`, with `ReadWritePaths=/etc/vettid-agent` so it can take each pairing's lock and write its `admin.json`, the package database readable, and (0.1.14) `/var/lib/vettid-policycheck` (root, 0700, made by the tmpfiles file below) writable for the pending marker and the record of the pass, `CapabilityBoundingSet=CAP_DAC_READ_SEARCH CAP_CHOWN` (`CAP_DAC_READ_SEARCH` to read polkit's folders where a distribution makes them polkitd's; `CAP_CHOWN` (chosen) because its write of `admin.json` sets the file's group, and nothing narrower does), `ReadWritePaths=-/var/lib/rpm -/usr/lib/sysimage/rpm` only because rpm itself writes its `-shm` and `-wal` files and its `.rpm.lock` and `.keyring.lock` there (the pass opens nothing there for writing; a test shows the main database file unchanged after a pass; the pass first requires the main file to exist there, since a root `rpm -q` in an empty writable folder creates a database and answers "not installed"; a database folder that `rpm -E %{_dbpath}` names other than these two gives `pkg_database` at once, before any `rpm -q`, since rpm's own write would fail there; chosen), `RestrictAddressFamilies=none` (0.1.15: no address family at all, since a group source that would need a socket or the network is refused first, §11.4 "Group sources"), and `TimeoutStartSec=720` for the pass's deadline, and (0.1.15) `InaccessiblePaths=-/run/dbus`, `TemporaryFileSystem=/run/systemd:ro` and `BindReadOnlyPaths=-/run/systemd/userdb` (below; it logs to its standard error, so it binds no journal socket). It has no `[Install]` section (0.1.14, chosen): `vettid-policycheck.timer` (`OnBootSec=2min`, `OnUnitActiveSec=24h`, `WantedBy=timers.target`, no `RandomizedDelaySec=`) starts it 2 minutes after boot, so that nothing waits for it, and again 24 hours after each start of the service, counted in running time, since the timer's clock stops while the computer sleeps (0.1.21; chosen; not in the spec: a net under the watches after 24 hours of running time, for a change they don't see, §11.4 "What the watches don't see"); a timer enabled long after boot fires at once, so `install` starts one pass itself, and then starts the timer. There is no `RandomizedDelaySec=` (chosen; not in the spec): measured, that delay applies to `OnBootSec=` as well, so the pass at boot could come up to an hour late, and one computer has no load to spread. A oneshot wanted by `multi-user.target` keeps the boot "starting" for as long as it runs, up to 12 minutes when a lock is stale; the timer is the simplest form that keeps the unit and its time limit as they are. The unit writes every installed pairing's `admin.json`. AGENT-LINUX-CHECKER §2 and §3.6 add (0.1.7): `ReadWritePaths=/run/vettid-policycheck` and `After=systemd-tmpfiles-setup.service` on the service, which exits 0 whenever it ends by itself (0.1.14: systemd's kill at 720 seconds ends it as failed, and `StartLimitIntervalSec=0` lets its next start come) and has `StartLimitIntervalSec=0`; `vettid-policycheck-req.path` for the helper's requests; and `/etc/tmpfiles.d/vettid-policycheck.conf` and `/etc/tmpfiles.d/vettid-checker.conf` | in `/etc/systemd/system/`; the first `install` adds them, the last uninstall removes them (the instances too) |
| The checker oneshot (chosen principles; 0.1.6, GC #29458) | a `Type=oneshot` unit apart from the policy check above, with the system bus, which asks polkitd and logind the live questions and writes a root-only result for the helper to read (§11.4, "Who asks"). Its unit names, files, request mechanism, folder and the wait's bound are specified in the checker's own design note, AGENT-LINUX-CHECKER (0.1.3), reviewed before its code (AGENT-PLAN §9 rule 6); its unit names keep this section's separate prefixes below | its result is root-only; its units and files are removed by that pairing's uninstall |

- **The units' `/run/systemd`** (0.1.15; chosen, not in the spec). Under
  SELinux enforcing (Fedora 44 and 45, AlmaLinux 10), a start with
  `InaccessiblePaths=` over a socket node under `/run/systemd` fails
  with
  status 226 (an AVC on `mounton`). So every unit that hid
  `/run/systemd/private` this way now has `InaccessiblePaths=-/run/dbus`
  and `TemporaryFileSystem=/run/systemd:ro`, an empty read-only tmpfs
  over the folder (no `-`: a unit that can't build it doesn't run), and
  binds back, one entry at a time, only what it needs. The policy-check
  unit binds `/run/systemd/userdb` read-only, for the group sources it
  reads. The run helper's unit is in §6.
  `InaccessiblePaths=/run/systemd`
  as a whole folder was measured too; it fails with 226 on systemd 257
  (AlmaLinux 10, Debian 13), for a reason not found, so it isn't used.
  **A stated limit:** the policy-check unit binds the whole userdb
  folder, so `io.systemd.DynamicUser`, which PID 1 serves with its
  Manager, Unit and Job interfaces, is visible there to our own uid-0
  code, and to rpm, pacman and `getent` from package files. Seeing the
  folder isn't being able to connect: the unit has no address family, so
  nothing in it can connect to the socket. SELinux
  refuses hiding or binding a single socket in that folder. The run
  helper's unit doesn't have it: the member's work sees no userdb under
  `/run/systemd`, and only the root helper reads the view.
- **Separate prefixes.** The run root is outside `/var/lib/vettid-agent/`,
  so a pairing named `run` can't meet it. The helper's units have their
  own prefix, so no pairing's name can make one of them
  (`vettid-agent-x-run` is pairing `x-run`'s; chosen).
- **The configuration** holds the member's uid, the uids of the three
  accounts, the `--run-path` folders, the `--run-env` values, whether
  `--no-tpm` was given. It is readable by the connector's account and
  not by the member, since a `--run-env` value may be private. The stub
  needs nothing from it: the socket's path comes from `<n>`, and the
  connector's account from `<h>` (§3). It is one file (chosen; not in
  the spec; 0.1.6): the Windows mode keeps `--run-path` and `--run-env` in a second, administrator-only
  `<n>.run.json` because its main configuration is readable by the
  member (GC #29119, #29120), and here `service.json` is already closed
  to the member, so no second file is made (0.1.6).
- **The accounts kept apart.** `install` refuses, and the service and
  the helper check at each start, that:
  - no runner is in `vettid-c-<h>` or `vettid-m-<h>`;
  - the connector's account isn't in `vettid-m-<h>`;
  - the member isn't in `vettid-c-<h>`;
  - each runner's own group has no members and is no other user's
    primary group (a run's inputs are readable through it, §7);
  - the connector's own group `vettid-c-<h>` is held to the same rule: no
    listed member, and no other user's primary group, since
    `service.json` (0640, holding `--run-env` values) and the helper's
    socket are readable through it (chosen; 0.1.6, GC #29264);
  - the member isn't uid 0.

## 3. The channel's Unix-socket end

It follows A3.10a as merged (vettid-agent 311d86b): the same hellos,
`Op`s, refusal codes and `Admit` rules, with the peer's uid in place of
the Windows token. It is built (vettid/vettid-agent#55, A5.6's first PR).

- **The socket is made by systemd** (`vettid-agent-<n>.socket`):

  ```ini
  [Socket]
  ListenStream=/run/vettid-agent/<n>.sock
  SocketUser=vettid-c-<h>
  SocketGroup=vettid-m-<h>
  SocketMode=0660
  DirectoryMode=0755
  Accept=no
  RemoveOnStop=yes

  [Install]
  WantedBy=sockets.target
  ```

  `install` enables both socket units (this one and the helper's,
  §6), so the channel exists again after a reboot.
  `/run/vettid-agent/` is made by systemd, root-owned, 0755. Only the
  member (through the group) and root can connect.
- **The service** takes the socket from systemd: `LISTEN_FDS` and
  `LISTEN_PID` must name its own pid with exactly one descriptor, fd 3.
  It removes the variables, and checks that fd 3 is a listening
  `AF_UNIX` stream socket bound to `/run/vettid-agent/<n>.sock`. It
  stops otherwise, and never makes or binds a socket itself.
- **Who a client is.** The service reads the client's uid with
  `SO_PEERCRED` on the accepted connection: the credentials the kernel
  recorded at `connect`, never the pid and never anything the client
  says. The client is:
  - **the member** when the uid is the configuration's member uid;
  - **an elevated administrator** when the uid is 0, which on Linux is
    a command under `sudo`;
  - anyone else is refused (`not_allowed`), though the socket's mode
    already keeps them out.

  `Admit` then applies unchanged: tools for the member only, `pair`
  and `forget` for root only, `status` for either. A root client gets
  no tool. `member_is_admin` is §11.
- **The client's checks** (the stub and the elevated `pair`, `forget`
  and `status`), before sending anything:
  1. `lstat` the socket's path. It must be a socket, not a link, and
     owned by `vettid-c-<h>`, the uid looked up in the system's user
     database by the name `<h>` gives.
  2. `lstat` its folder and every folder above it up to `/`. Each must
     be a folder owned by root with no group or other write. Folders
     only root can change mean nobody else can swap the socket between
     this check and the connection.
  3. Connect, then read the server's uid with `SO_PEERCRED`. With
     socket activation it is the uid that called `listen`, systemd's
     (0), so the client accepts 0 or `vettid-c-<h>`, and refuses any
     other.

  The outcomes:
  - **a missing socket or connector account** is `ErrNoService`;
  - **a failed check in 1, 2 or 3** is `ErrNotService` (A3.10a's split);
  - **a socket the account may not open** is `ErrAccessDenied` (§10).

  The stub answers both `ErrNoService` and `ErrNotService` with the
  "No service" text.
- **Sandboxed clients** (the lead's call). The Windows end refuses an
  AppContainer client, since its token says it is sandboxed (A3.10a).
  Linux has no such mark on a connection, and the channel makes no
  check for one:
  - **Flatpak** apps run with a `/run` of their own, in which the host's
    `/run/vettid-agent/` isn't mounted unless the app is granted it
    (`--filesystem=/run/vettid-agent` or a host-wide permission), so
    they can't reach the socket;
  - **strict snaps** see the host's `/run`, but their AppArmor profile
    doesn't allow connecting to the socket, so they can't reach it
    either;
  - a sandbox that does expose the socket is the member's choice, and
    its client, which has the member's uid, **is the member**;
  - so is **any other process with the member's uid**: the uid is the
    only identity the channel reads.
- **Nothing else crosses**: no descriptor, no path, no configuration
  from the client (note §4). Files in and out (A3.10d) are framed
  messages of their own, as on Windows.

## 4. The connector service

`vettid-agent-<n>.service`, started on demand by the socket (Q5 b):

```ini
[Unit]
Description=VettID agent connector (<n>)
Requires=vettid-agent-<n>.socket vettid-runhelper-<n>.socket
After=vettid-agent-<n>.socket vettid-runhelper-<n>.socket
StartLimitIntervalSec=60
StartLimitBurst=3

[Service]
Type=simple
User=vettid-c-<h>
Group=vettid-c-<h>
ExecStart=/usr/local/libexec/vettid-agent/vettid-agent service --name <n>
StateDirectory=vettid-agent/<n>
StateDirectoryMode=0700
LoadCredentialEncrypted=vettid-<n>-data-key:/etc/vettid-agent/<n>/data-key.cred
Restart=on-failure
RestartSec=5
UMask=0077
SyslogIdentifier=vettid-agent-<n>
NoNewPrivileges=yes
CapabilityBoundingSet=
AmbientCapabilities=
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectProc=invisible
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
RestrictNamespaces=yes
RestrictSUIDSGID=yes
RestrictRealtime=yes
LockPersonality=yes
MemoryDenyWriteExecute=yes
SystemCallArchitectures=native
LimitCORE=1
KeyringMode=private
```

- **The hardening is chosen.** The service reads programs (to hash and
  copy them) but never writes outside its state folder. It reaches the
  relay and the helper's socket, and needs no capability. The service
  starts no program itself, so its sandbox is its own and not a run's
  (contrast §6).
  - `ProtectHome` costs nothing, since a program under `/home` fails the
    administrator-only rule anyway (owner a, GC #15787).
  - `MemoryDenyWriteExecute` doesn't affect `memfd_create`; the code PR
    confirms it with a test.
- **Restart and stop.** `Restart=on-failure`, at most 3 starts a minute
  (AGENT-SEPARATE-ACCOUNT §3). systemd's start limit counts every start,
  those the socket makes included, not only restarts after a crash.
  Since the service stays up while clients come and go and stops only
  after its idle time, a client that reconnects often doesn't reach it;
  a crash loop does, and then §4's "can't start" applies (said
  plainly). The idle stop of AGENT-PLAN §4.9 is the service exiting 0;
  the socket stays, and the next client starts it again.
- **When the service can't start** (its credential can't be unsealed,
  §5), systemd stops trying after the start limit and marks the
  socket failed too (`service-start-limit-hit`). `RemoveOnStop` then
  removes the socket file. The stub gets "No service"; `status` as root
  reads both units' state and their last result and says what failed
  and what to run. The elevated `pair` and `forget` work without the
  service (§5), and end with `systemctl reset-failed` on both units and
  a start of the socket (chosen).
- **Logs** go to the journal through standard error under
  `vettid-agent-<n>`. They hold only the pairing's name, the tool, the
  outcome code and a resolved program path (A5.6), (0.1.11) except the one event AGENT-SEPARATE-ACCOUNT §3 "Logs" (0.1.19) allows: a run ended because the member was found an administrator (Administrators on Windows, `member_is_admin` on Linux) adds its request id, slot and process count.
- **The accounts check** (A5.6, note §8). At each start the service
  reads the configuration and refuses runs and proxies, with `status`
  saying why, if:
  - its own uid, or a runner's, is the member's or 0, or is in an
    administrator's group (§11);
  - the runners' uids aren't two distinct uids other than its own;
  - any check of §2's "The accounts kept apart" fails.

  (0.1.29; vettid/vettid-agent#239; chosen; not in the spec) `/etc/passwd`
  and `/etc/group` are opened without following a link and without
  waiting on a FIFO, and must be regular files; otherwise the local
  account databases count as unreadable and runs and proxies are
  refused. This holds wherever the connector reads them (this check, the
  helper's at its start, the connector group's gid and a member's home
  folder). A computer whose `/etc/passwd` or `/etc/group` is a link
  passed this check before 0.1.29 and is refused now.
- **Before it sends a secret to the helper**, the service checks the
  helper's socket as a client checks the channel (§3):
  - a socket, not a link, owned by root;
  - every folder up to `/` root-owned with no group or other write;
  - the server's uid 0.

## 5. The data key: a systemd credential (TPM 2.0, or `--no-tpm`)

This is the key-handling change of AGENT-PLAN §4.2 ("In the
separate-account mode", Linux), reviewed here before code.

- **What is sealed.** The state file's data key itself: 32 random bytes,
  sealed as the systemd credential `vettid-<n>-data-key`.
  - The state file keeps its format (`internal/state`). Its header names
    the protector `systemd-cred` (chosen) and has no `wrapped_key`
    member at all (absent, not empty); the code PR adds the vector.
  - The service refuses a state file whose protector is anything else.
- **How it is sealed.** By root, with `systemd-creds`:
  - with a TPM 2.0: `systemd-creds encrypt --name=vettid-<n>-data-key
    --with-key=host+tpm2 --tpm2-pcrs= --tpm2-public-key= - <path>`,
    with the key on standard input (never in an argument). The empty
    `--tpm2-public-key=` keeps a signed-PCR public key the system may
    have (systemd 252 and later look for one by default) from binding
    the key to PCR 11; the code PR tests the key still opens after PCR
    11 changes in swtpm;
  - with `--no-tpm`: the same with `--with-key=host`.

  `<path>` is always a fresh `data-key.cred.new` (any leftover is removed
  first). Then the command opens it, `fsync`s it, renames it over
  `data-key.cred`, and `fsync`s the folder. `systemd-creds` may warn that
  the folder isn't on encrypted media; `install` expects that warning
  and says what it means.

  Three choices here:
  - **`host+tpm2`** (chosen; the spec says "sealed to the TPM 2.0") needs
    both the TPM and the host key in `/var/lib/systemd/credential.secret`.
    So a copy of the disk without that computer's TPM opens nothing,
    and nor does the TPM without the disk.
  - **No PCRs** (`--tpm2-pcrs=` empty; chosen). This matches the
    same-account TPM protector, which has no PCR policy in v1 (chosen
    there too): PCR 7 changes with firmware and Secure Boot updates,
    and the key would then be lost.
  - **The credential's name binds it to the pairing**, since systemd
    refuses one loaded under another name.
- **The elevated commands work without the service** (chosen; see §4,
  "When the service can't start"). `pair`, `forget`, `install
  --upgrade` and uninstall take the lock (`flock` on
  `/etc/vettid-agent/<n>/lock`), so no two of them interleave, and
  `pair` and `forget` stop the socket and the service before they touch
  the state or the key. A stopped service can't write the old state
  back, and a stopped socket can't start it again.
- **`install`** seals a placeholder: a fresh random key that no state
  uses (chosen). `LoadCredentialEncrypted=` fails the unit when the
  file is missing, so without a placeholder the service couldn't start,
  and `status` and `pair` would have no service to talk to.
- **The elevated `pair`** makes the real key: a new key at each pairing,
  as today.
  1. Takes the lock.
  2. **Is there a pairing?** If the service runs, `pair` asks it over the
     channel; if not, it asks `vettid-agent state-wipe --check` (run as
     the connector's account, step 4) whether a state file is there;
     root never looks in the state folder. Without `--restart`, an
     existing pairing is refused before any key is touched, whether or
     not the key still opens it (after the TPM was cleared, say), and
     the refusal says to use `--restart`. `pair` never decrypts the key.
  3. Stops the socket and the service together (`systemctl stop
     vettid-agent-<n>.socket vettid-agent-<n>.service`), so no stub can
     start the service again with the old key while `pair` works. A
     run in flight ends, which discarding a pairing or making the first
     one may do.
  4. With `--restart`, deletes the old state file. Not as root: the
     command starts itself as the connector's account (`vettid-agent
     state-wipe --name <n>`, the same uid drop as the launcher's, §8),
     which opens the state folder with `O_DIRECTORY|O_NOFOLLOW` and the
     file relative to it with `O_NOFOLLOW|O_NONBLOCK`, checks with
     `fstat` that it is a regular file with one link owned by
     `vettid-c-<h>`, overwrites it, and removes it. Root never follows
     a path inside a folder the connector's account can change (chosen;
     a link or a FIFO planted there is refused, §13).
  5. Checks the TPM (below), generates the key (`getrandom`), seals it
     as above, and zeroes it in its memory.
  6. `systemctl reset-failed` on both units, then `systemctl restart`
     on the service (which starts its socket too). A restart, not a
     start: even if something started the service while `pair` worked,
     the one running afterwards is a new one that loaded the new key.
  7. Connects and sends the pairing code (A3.10a's console exchange).
     If the pairing then fails, the new key stays unused, and the next
     `pair` replaces it.
- **The elevated `forget`:**
  1. Takes the lock and stops the socket and the service together, as
     `pair` does.
  2. Overwrites and deletes the state file, as the connector's account,
     as `pair` does.
  3. Seals a new placeholder in place of the key, by the same
     `.new`-then-rename steps, so `data-key.cred` is never missing, even
     if the command stops midway.
  4. `reset-failed` on both units, then starts the socket only, so the
     next service to start loads the placeholder, **and only after a good
     wipe and a durable seal** (as the merged `forget` does): otherwise
     the units stay stopped and the command says what was and wasn't done.
- **Rotation.** v1 has only `pair --restart`, which makes a new key
  with a new pairing (AGENT-PLAN §4.2's "any later rotation also goes
  through an elevated command"). A rotation that keeps the pairing is
  not built.
- **The old sealed key.** After the rename, the command overwrites the
  old `data-key.cred`'s bytes through a descriptor it opened before the
  rename, then closes it. On a copy-on-write file system or an SSD that
  is a best effort, said plainly; the sealed key alone opens nothing
  without the TPM.
- **How the service reads the key.** From
  `$CREDENTIALS_DIRECTORY/vettid-<n>-data-key` only. systemd decrypts it
  at each start into a folder only the service's account and root can
  read, outside the state folder. It must be exactly 32 bytes. The service
  never reads the `.cred` file, and takes no key or key path from
  anywhere else.
- **The TPM check.** `install` runs `systemd-creds has-tpm2` and reads
  its first line (`yes`, `no` or `partial`) and its `+`/`-` lines, not
  only its exit code, which is a bitmask:
  - `yes` (exit 0) is a usable TPM 2.0;
  - `+firmware` and `+driver` with `-libraries` is a TPM that systemd
    can't use yet: `install` stops and says to install the TPM 2.0
    libraries;
  - `+firmware` and `+driver` with `-system` is a TPM this systemd was
    built without support for: `install` stops and says so;
  - in both, `--no-tpm` is refused, since a TPM is there;
  - `-firmware` and `-driver` is none;
  - `+driver` with `-firmware` (a TPM that works but that the firmware
    doesn't report, after a legacy-BIOS boot) isn't taken as none:
    `install` tries a seal with the TPM, and allows `--no-tpm` only if
    that seal fails (the lead's call);
  - a TPM that `has-tpm2` reports usable but that then fails to seal
    stops `install` with systemd's error. `--no-tpm` stays refused,
    since a TPM is there. The way out is to repair or clear the TPM in
    the firmware, and the text says so (chosen);
  - output it can't read stops `install` with a plain message rather
    than counting as none;
  - (0.1.27) **systemd 252 and 253 print no `libraries` line** (their
    source; measured on Debian 12, systemd 252: `partial`, `-firmware`,
    `-driver`, `+system`, `+subsystem`, exit 3). On those two versions
    only, the missing line is allowed and means unknown, not absent:
    the other four lines are still required, with exit 0 for `yes` and
    not 0 otherwise, and from 254 on a missing line is output it can't
    read. `-firmware` and `-driver` is none, as above. `+firmware
    -driver`, `-system`, and `-subsystem` or `-device` with `+firmware
    +driver`, stop as above, each with its own text and without a seal.
    Otherwise, where there is a sign of a TPM (`yes`, `+driver -firmware`,
    or `+firmware +driver` with every other line a plus),
    `install` always tries a seal with the TPM, also for `yes`; if it
    fails, `install` stops: never the host key, never `--no-tpm`. Its
    text names the missing TPM 2.0 libraries as a possible cause and
    doesn't advise clearing the TPM (chosen; the text is NEW, §12).
    `pair` decides the same way;
  - (0.1.27) **every trial seal** (the one for `+driver -firmware`, and
    the one above) is made with the TPM alone (`tpm2`), and `install`
    makes it only after the person has confirmed the install, so
    nothing is made before that and a broken host key isn't taken for a
    broken TPM (chosen). `pair` makes the same trial.
  - Without one, `install` stops with a plain message unless `--no-tpm`
    is given. With one, `--no-tpm` is refused (the lead's call, §11).
  - The choice is recorded in the configuration. `pair` checks again,
    and a pairing installed with a TPM whose TPM is gone is refused
    rather than sealed to the host key. `+driver -firmware` counts as
    there for `pair` too, by the same trial seal. `forget` can't seal a
    `host+tpm2` placeholder then either. `status` says the way out:
    uninstall, then `install --no-tpm` (chosen).
  - `install` says, and `status` shows, when the key is sealed to the
    host key only: readable by root and not bound to hardware.
- **When it can't be unsealed** (the TPM was cleared or replaced, or the
  host key was removed), the unit fails at start (§4). `status` as root
  says the key can't be unsealed on this computer and that
  `pair --restart` makes a new one (chosen; the text is NEW, §12).
  `pair --restart` works then, because it needs no service until step 6.
- **On `device.unlinked`** the service deletes the state file it owns
  and marks the pairing gone. The credential stays until an elevated
  `forget`, and `status` says so (AGENT-PLAN §4.2, "Wipe in the
  separate-account mode").
- **Said plainly.**
  - Root on the computer can unseal the key: it can run `systemd-creds
    decrypt`, or start the unit. The TPM binds the key to this computer
    against a copied disk, not against its own administrator.
  - With no PCRs, anyone who starts that computer from other media and
    can read its disk (a disk without full-disk encryption) can unseal
    the key, as root on it would.
  - With `--no-tpm`, a copy of the disk that includes
    `/var/lib/systemd/credential.secret` opens the state.
  - As with the same-account TPM protector, an old copy of the state
    file and of `data-key.cred`, recovered from a backup or the raw
    disk, opens on the same computer until the TPM is cleared
    (AGENT-PLAN §4.2, accepted for v1).

## 6. The run helper

The one root component (AGENT-SEPARATE-ACCOUNT §3, "Starting a run as
the runner"). The connector can't start a process as another uid, so
the helper does that, and the cleanup that needs root, and nothing
else.

- **One per pairing** (chosen): `vettid-runhelper-<n>.socket` and
  `.service`. It reads only its own pairing's runner uids, so a flaw
  in one pairing's helper connection can't reach another pairing's
  runners.
- **Its sandbox is every run's sandbox.** Runs are the helper's
  children, so they inherit its seccomp filter, mount namespace,
  limits and keyring mode. So every option on the helper's unit is
  chosen for runs, not for the helper (chosen rule):
  - no `RestrictAddressFamilies`, since runs need the network;
  - no `MemoryDenyWriteExecute`, which breaks JIT runtimes;
  - and nothing else that would stop a program working.

  ```ini
  # vettid-runhelper-<n>.socket
  [Socket]
  ListenStream=/run/vettid-runhelper/<n>.sock
  SocketUser=root
  SocketGroup=vettid-c-<h>
  SocketMode=0660
  DirectoryMode=0755
  Accept=no
  RemoveOnStop=yes
  TriggerLimitIntervalSec=60
  TriggerLimitBurst=30

  [Install]
  WantedBy=sockets.target

  # vettid-runhelper-<n>.service
  [Unit]
  Description=VettID agent run helper (<n>)
  Requires=vettid-runhelper-<n>.socket
  After=vettid-runhelper-<n>.socket
  StartLimitIntervalSec=60
  StartLimitBurst=30

  [Service]
  Type=simple
  ExecStart=/usr/local/libexec/vettid-agent/vettid-agent runhelper --name <n>
  Restart=on-failure
  RestartSec=5
  Delegate=yes
  KillMode=control-group
  UMask=0077
  NoNewPrivileges=yes
  RestrictSUIDSGID=yes
  RestrictRealtime=yes
  LockPersonality=yes
  ProtectKernelTunables=yes
  ProtectKernelModules=yes
  ProtectKernelLogs=yes
  ProtectClock=yes
  ProtectHostname=yes
  SystemCallFilter=~@mount @module @reboot @swap @raw-io @clock
  SystemCallErrorNumber=EPERM
  PrivateDevices=yes
  KeyringMode=private
  LimitCORE=1
  PrivateTmp=yes
  PrivateIPC=yes
  TemporaryFileSystem=/dev/shm:mode=1777,size=256M
  TemporaryFileSystem=/var/lib/vettid-agent-run/<n>:mode=0711,size=1G,noswap
  ProtectSystem=strict
  ProtectHome=yes
  ReadOnlyPaths=-/run/lock
  InaccessiblePaths=-/run/dbus
  TemporaryFileSystem=/run/systemd:ro
  BindReadOnlyPaths=/run/systemd/inaccessible
  BindReadOnlyPaths=-/run/systemd/journal/dev-log -/run/systemd/journal/socket -/run/systemd/journal/stdout
  RuntimeDirectory=vettid-runhelper-<n>-view vettid-runhelper-<n>-copy
  RuntimeDirectoryMode=0700
  BindReadOnlyPaths=/run/systemd/userdb:/run/vettid-runhelper-<n>-view/userdb
  BindReadOnlyPaths=-/run/systemd/resolve:/run/vettid-runhelper-<n>-view/resolve
  BindReadOnlyPaths=/run/vettid-runhelper-<n>-copy:/run/systemd/resolve
  CapabilityBoundingSet=CAP_SETUID CAP_SETGID CAP_CHOWN CAP_FOWNER CAP_DAC_OVERRIDE CAP_KILL
  SyslogIdentifier=vettid-runhelper-<n>
  ```

  It starts when the connector first connects, and exits 0 once that
  connection has closed and both slots are clean, so the next
  connection finds a fresh one (chosen). (0.1.9: after a hidden path
  showed through it exits once its connection has closed whether or not
  a slot is clean, and it exits 1, not 0, when a run it ended at once
  can't be shown to have ended; see the hidden-path item below and §9.)
  `Restart=on-failure` brings it
  back after a crash.

  **The start limits** (chosen; 0.1.6, GC #29357 and #29427). The helper
  exits after the connector's connection closes, so each connection is
  a start. The connector keeps one connection and reuses it while the
  helper lives (vettid-agent `runs_linux.go`), so the limits count
  activations, not runs. systemd's default start limit (five in ten
  seconds) would stop the units after a few reconnects, so the helper's
  unit allows thirty starts in sixty seconds (`StartLimitIntervalSec=60`,
  `StartLimitBurst=30`), where the service's is three in sixty (§4). The
  socket gets the same thirty in sixty (`TriggerLimitIntervalSec=60`,
  `TriggerLimitBurst=30`): its own default is twenty activations in two
  seconds (systemd.socket(5)), which is looser, so thirty in sixty is the
  chosen ceiling for steady use, the same as the unit's. The helper is
  not kept running instead: a root helper that lives only for its
  connection is the smaller target. The connector refuses a run with a
  plain notice when a limit has stopped the helper (a start-limit failure
  is a refusal, never a hang), and `status` says so. **Recovery differs by
  limit** (systemd.socket(5) and systemd 262.2's `socket.c`; not run
  here; the recovery step measured by the PR's reviewer). With both at
  thirty in sixty, for socket activation the socket's trigger limit
  fires first ("enforced before the service activation is enqueued"), so
  the unit's limit is reached by `Restart=on-failure` restarts and by
  manual starts, which also count (and, in a narrow timing case, by an
  activation just after the socket's window rolls, since the two windows
  start apart). Past the socket's limit the socket "will not be
  connectible anymore until restarted", and with `RemoveOnStop=yes` its
  file is gone. A hit of the service's start limit also fails the
  `Accept=no` socket (`service-start-limit-hit`, as §4 says of the
  connector's). **A restart of the socket does not clear the trigger
  counter** (measured on systemd 262.2: the first connection inside the
  minute failed the socket again). Whether `reset-failed` on both units
  clears it inside the minute varied between the reviewers' measurements
  (it did on units that aren't loaded, and in one of two runs on a
  loaded one), so the recovery below does not rely on it. So the recovery depends on the limit hit.
  **For a trigger-limit hit** (the socket's): wait out the trigger
  interval (60 seconds), then `systemctl reset-failed` on **both** the
  helper's socket and its service, then restart the socket
  (`systemctl restart vettid-runhelper-<n>.socket`), then check that a
  connection succeeds. **For a service start-limit hit:** `reset-failed`
  on both and restart the socket at once. The code PR tests each; `status`
  names the steps. The merged text carries the
  older reason and advice (vettid-agent `internal/install/units.go`
  lines 127-130, and the notice in `runs_linux.go` near line 158, which
  gives `reset-failed` alone and no socket restart, so it is wrong too),
  and `files_linux.go` lines 92 and 104-105 still say "exactly as strict
  as openat2" and "the RESOLVE_NO_XDEV of the old call": code
  follow-ups, not changed here.

  What each option gives:
  - **`ReadOnlyPaths=-/run/lock`** (chosen; 0.1.6, GC #29357). With
    `ProtectKernelTunables=yes`, `ProtectSystem=strict` leaves
    `/run/lock` (1777) writable (measured on systemd 255), which this
    section says is read only to runs; the line makes it so. The `-`
    keeps a computer without the folder from stopping the helper.
  - **`InaccessiblePaths=-/run/dbus -/run/systemd/private`** (chosen;
    0.1.6, GC #29427). The D-Bus system socket (`/run/dbus`) and systemd's
    private socket are out of reach of the helper and of every run.
    systemd's polkit action `org.freedesktop.login1.set-self-linger` is
    `allow_any=yes` (checked on systemd 262.2), so any account, a runner
    included, can call `SetUserLinger` for itself over the bus; a
    lingering account gets a user manager outside the run's cgroup and
    sandbox that can keep the secret past the run. With those two sockets
    out of reach a run can't make that call over D-Bus. The helper needs
    neither (§11.5). The `-` keeps a computer without them from stopping
    the helper. (0.1.15) `/run/dbus` is still hidden by
    `InaccessiblePaths=`; systemd's private socket is no longer hidden
    by
    a line of its own: the unit puts an empty read-only tmpfs over
    `/run/systemd` (`TemporaryFileSystem=/run/systemd:ro`, no `-`) and
    binds back, one entry at a time and read-only (chosen): the empty
    nodes of `/run/systemd/inaccessible`, the journal's three plain
    sockets, each for a client that runs have
    (chosen): `dev-log` for `syslog(3)`, `openlog` and `logger(1)`,
    `socket` for the native protocol (`sd_journal_print`,
    `sd_journal_send`, programs that link libsystemd), and `stdout` for
    the stream protocol (`systemd-cat`, `sd_journal_stream_fd`), a
    second
    runtime folder, `vettid-runhelper-<n>-copy` (one for each pairing;
    chosen), bound read-only at `/run/systemd/resolve` and holding the
    helper's copies of the resolver's two files (below), the resolver's
    Varlink sockets that `install` kept (each bound by itself onto a
    file systemd makes in the copy folder, below), and, for
    the helper alone, resolved's own folder bound read-only into its
    0700
    view, with the userdb folder, view below. `notify` is not bound: the
    helper is `Type=simple` and
    runs get no
    `NOTIFY_SOCKET`, so nothing of the helper's or a run's uses it. A
    kept resolver socket is a plain name directly under
    `/run/systemd/resolve`, of the characters `A-Z a-z 0-9 . _ -` only
    (a
    colon would be read as the separator of `BindReadOnlyPaths=`);
    anything else is refused before the keep list and the unit are
    written. A socket that isn't bound isn't there. The journal's
    folder and the resolver's aren't bound whole, because their other
    sockets would then have to be hidden one by one, and SELinux refuses
    that for journald's Varlink socket and, on AlmaLinux 10, for a
    socket in the resolver's folder, which fails the start with 226. The
    helper's userdb view is `RuntimeDirectory=vettid-runhelper-<n>-view`
    (mode 0700; one for each pairing, since systemd removes it when the
    unit stops; chosen) with `BindReadOnlyPaths=/run/systemd/userdb:`
    that folder's `userdb` (no `-`): the member's work sees no userdb,
    and only the root helper reads it (§11.4 "Group sources").
  - **A hidden path that is made again shows through, so the helper
    checks it** (chosen; 0.1.7, GC #29873). `InaccessiblePaths=` mounts an
    empty node over each path in the helper's namespace; a daemon that
    unlinks its socket and binds a new one leaves the new file visible
    there (measured: `/run/systemd/private` after `systemctl
    daemon-reexec`, which a systemd upgrade does, on Ubuntu 24.04 and
    26.04, root's and 0700, which the helper, being root, could reach; on
    24.04 the resolver's Varlink socket after a restart of
    `systemd-resolved`, 0666). So at its start the helper records the
    device and inode of the empty nodes and checks that every hidden
    path that exists (`/run/dbus`, `/run/systemd/private` and the Varlink
    list below) is one of them, and checks them again before each run
    start and each proxy opening and on an `inotify` event (the folders
    that hold them, or a missing folder's nearest existing ancestor,
    re-armed as folders come and go; a watch it can't keep refuses runs). A path that is absent or goes away is no refusal,
    since nothing is there to reach (the `-` above, and sockets that come
    and go with their job). A path that exists and is not an empty node
    refuses as "not checked" and ends the running runs at once (frozen,
    then `cgroup.kill`, with no grace period, and an `error` with the code
    `hidden_path`; its `ended` says, as everywhere, whether the slot was
    cleaned, §9); the helper then closes its connection and exits (when,
    and with what code, is "As built" below), the
    connector takes that as an ordinary close and reconnects, and the next
    connection's helper mounts over the new file. (0.1.15) Hiding
    `/run/systemd/private` is now done through the folder: the tmpfs
    over `/run/systemd` holds nothing but the entries bound back one by
    one (above), so a socket the daemon makes again is not there.
    Between the daemon making the file again and the
    helper's event, a run can reach a 0666 socket, and a flaw in the
    helper can reach any of them, said plainly. The details are
    AGENT-LINUX-CHECKER §8's.

    **As built** (0.1.9, vettid/vettid-agent#141, merged as e1041cf).
    - **Identity by `lstat`.** Each hidden path is `lstat`ed, never
      followed or opened. One that exists must be one of the two empty
      nodes (0.1.15: bound from `/run/systemd/inaccessible`); an absent
      one is fine, and counts as hidden (so `/run/systemd/private`,
      `io.systemd.Manager` and the userdb sockets, which the tmpfs
      leaves out, are hidden when they are absent; anything else there
      that isn't one of the empty nodes shows through, and with no
      readable nodes the check still fails closed); a link counts as
      showing through; one
      already wrong at the helper's start counts as changed. The hidden
      paths are `/run/dbus`, `/run/systemd/private` and the hidden list
      of `/etc/vettid-agent/<n>/varlink.json` when that file is present
      and valid. An `lstat` error other than "no such file" or "not a
      directory" is a doubt, not an absence: it refuses as "not checked"
      without ending the running runs (`hidden:nodes`), as does a hidden
      path that exists when an empty node could not be read at the start.
    - **A lost watcher** (a `poll` error other than `EINTR`, `POLLERR`,
      `POLLHUP` or `POLLNVAL` on the watch, or a `read` error other than
      `EINTR` and "try again", which ends a read normally) is a breach of
      the watches: runs are refused as "not checked" (`hidden:watch`) and
      the running runs are ended as for a path that showed through. A
      watch that can't be added or kept whole, without being lost, only
      refuses runs until it is whole again.
    - **The `admin` result and the codes.** At a run's start the helper
      puts the hidden-path check's refusal into the administrator check's
      result: an `admin` result stays `admin`, a `clear` becomes
      `not_checked` with the code among its reasons, and a `not_checked`
      gets the code added. After a path has showed through, a start is
      refused through that result: `not_checked` with the code, or the
      administrator check's own `admin` result, which stays (its error is
      `member_is_admin`, or `service_account_admin` when only the service
      accounts' own are the cause). The guard gives one code, not a list
      (`hidden:watch` before `hidden:varlink_file`). A run that finds the latch only after its administrator
      check, or whose last check (§7) finds it, gets `error hidden_path`.
    - **The exit.** After a breach the helper exits once no connection is
      open, even if a slot's cleanup failed (chosen; 0.1.7's "once both
      slots are clean" did not say so). A connection it had already
      accepted is served first: one that came after the breach is answered
      by the ordinary merge (`admin` stays `admin`, anything else is "not
      checked") and closed once at least one request has been
      answered and every one still pending (several checks can be) is
      answered too, and a helper that
      has served no connection waits for the one that started it, so that
      its caller is not looped through restarts. A helper that stayed
      would keep mounts that no longer hide the new file. What a failed
      cleanup leaves is found by the next helper's own start-up cleanup,
      which keeps the slot out of use only if its own cleanup fails again;
      the run's cgroup and its folder live in the unit and go with it. If
      a run that was ended at once can't be shown to have ended, the
      helper exits **1** instead of 0, and `Restart=on-failure` starts the
      unit again after `RestartSec=5`, a start that counts toward the
      unit's thirty in sixty (§9, "A run ended at once").
  - **The resolver's files are copied before each run** (0.1.15; chosen;
    not in the spec; this replaces an earlier restart design). The
    resolver's name servers are in `stub-resolv.conf` and `resolv.conf`
    (the libc resolver reads one of them; `/etc/resolv.conf` links to
    it). A file bound by itself keeps its inode while resolved replaces
    it by a rename, so a helper that lives for days would give runs old
    name servers. So `/run/systemd` stays a read-only tmpfs, and the
    unit's second runtime folder, `vettid-runhelper-<n>-copy`, is bound
    read-only at `/run/systemd/resolve`. resolved's own folder is bound
    read-only into the helper's 0700 view. **Before each run start the
    helper copies** the two files from the view into the copy folder,
    each
    by its own temporary name (random, made new with `O_EXCL`, mode
    0600 until it is written completely, then 0644 just before) and
    then a rename, so a run never reads a half-written file; leftover
    temporary names are removed when the helper starts. The copy comes
    first; the kept sockets are looked at after it, so a refusal for
    a socket skips no copy. The copy also runs when the helper
    starts and before each administrator check, since the helper's own
    `sudo` looks up the machine's name:
    - the copy folder is 0700 until the helper sets 0755 at its start
      (`Prepare()`, through a descriptor opened `O_NOFOLLOW` and
      `O_DIRECTORY`, before the helper serves), and no run exists
      before that. If that fails, or the folder isn't root's, no
      copies are made, and it is logged;
    - each file is judged on the descriptor it reads (opened
      `O_NOFOLLOW`, `O_NONBLOCK` and `O_CLOEXEC`; a regular file,
      owned by `systemd-resolve` by name (root where there
      is no such account, since the uid differs by system), not writable
      by group or others, readable by others, with one hard link, at most
      64 KiB). The one symbolic link accepted is `stub-resolv.conf`
      pointing to `resolv.conf`, by the exact `readlink` text, which
      resolved makes with the stub off. Contents are copied as they
      are;
    - a file that resolved replaced between the open and the `fstat`
      (no link left) is opened again, a few times; if it is still being
      replaced, the old copy is kept and the next copy takes the new
      one (chosen);
    - a failed or unsafe copy removes the old copy and is logged; runs
      go on (no run is refused for it).
    A run already going sees new servers only if a copy was made
    since: at another run start or at an administrator check. A run
    alone keeps what it started with. The unit is ordered
    `After=systemd-resolved.service` (no `Wants=`; chosen), so that
    resolved's folder is there when the unit starts; when the folder is
    absent while `/etc/resolv.conf` leads there, the helper logs one
    line, and the rest is a limit (below).
    **The kept sockets' mount points** are files systemd makes in the
    copy folder, root's; the renames of the copies leave them alone.
    Before a run start (and when the helper starts) each kept resolver
    socket that is there must be a socket, by `lstat` of its name in the
    private view (a name that is a link, to another socket too, counts
    as not one); if it is there and is not, or if `lstat` fails with
    anything but "no such file" or "not a directory" (a doubt, not an
    absence, as in the hidden check), the run start is refused with
    the code `kept_socket` (chosen). The member's text, word for word
    (approved): "something this computer's runs use to find internet
    addresses isn't set up safely, so no run is made; tell your
    administrator". The helper's journal line names the path.
    Measured by hand: a `DNSStubListener=no`
    change reached a new run, and a running one after a later copy,
    with no restart, and a run can't write under `/run/systemd`, even
    from its own user namespace (no test uses a user namespace).
    **Limits, said plainly:** resolved can change a file between the
    copy
    and a run's first read, so a run can read servers one change old
    until it reads again; a run started beside a going one makes its
    copy
    while the other reads the folder, which the rename keeps whole; and
    a
    kept resolver socket that resolved made again after a restart is
    dead
    in the helper's view, so glibc then uses the stub (which depends on
    the machine's NSS settings). Also: a failed removal of an old copy
    can leave it; the kept socket is looked at before a start, not
    again after each change on the host; a root-owned
    `stub-resolv.conf` beside an existing resolver account is left out
    (not copied); each copy makes the hidden guard check everything
    again; and a folder of resolved's that is absent when the unit
    starts stays absent for that helper. Measured on
    Ubuntu 26.04 and Fedora 45: resolved's
    `systemd-resolved-varlink.socket` keeps its inode across a restart,
    so its bind stays good; a socket that resolved makes itself would
    be dead, and that is a limit.
  - **systemd's Varlink sockets stay reachable, said plainly, and the code
    PR hides them by what they serve, not by folder** (chosen; not in the
    spec; 0.1.6). On systemd 262.2 many Varlink sockets are mode 0666
    and are not under the two hidden paths: for example
    `/run/systemd/io.systemd.Manager` (`io.systemd.Unit.StartTransient`
    and others), `io.systemd.Login`, `machine/io.systemd.Machine`,
    Credentials, Hostname, Import, `sysext`, SysUpdate, and
    `journal/io.systemd.journal` (measured by the PR's reviewers). A
    socket's name does not say what it serves: `userdb/io.systemd.
    DynamicUser` is 0666 and serves `io.systemd.Manager`, `Unit`, `Job`
    and `ManagedOOM` as well as `io.systemd.UserDatabase`, and the
    resolver's monitor is a separate socket,
    `resolve/io.systemd.Resolve.Monitor` (reviewers' measurements). Each service asks polkitd itself about the caller, so
    the caller needs no bus. On 262.2 `io.systemd.Login` has no linger
    method, and starting a transient unit or registering a machine asks
    an administrator by polkit's defaults, so no way to linger or to
    escape the run's cgroup through them is known; but that rests on
    polkit's defaults and on interfaces that are growing. So **the rule
    is by interface**: the code PR asks each Varlink socket under
    `/run/systemd` that a runner can reach what it serves (`org.varlink.service`'s
    `GetInfo`) and hides, in the unit's `InaccessiblePaths=` (0.1.15: by
    not binding it into the tmpfs over `/run/systemd`; the kept resolver
    sockets are bound one by one, and `varlink.json`'s hidden list names
    what was left out; `varlink.json` lists only sockets in the
    resolver's
    folder, the one place under `/run/systemd` whose sockets are bound
    back or left out), **every
    socket that serves any interface outside exactly this set:
    `io.systemd`, `io.systemd.service`, `org.varlink.service`,
    `io.systemd.UserDatabase` and `io.systemd.Resolve`**. Names are
    matched exactly, not by prefix, and a socket that can't answer
    `GetInfo` is hidden. Exactly four paths are exempt, by path, because
    they are not Varlink: `/run/systemd/journal/dev-log`,
    `journal/socket`, `journal/stdout` and `/run/systemd/notify` (what
    `install`'s judging leaves out; the unit binds back only the three
    journal sockets); every
    other socket under `/run/systemd` a runner can reach is judged, and
    hidden unless it answers with interfaces inside the set. As measured,
    `resolve/io.systemd.Resolve` serves `io.systemd`,
    `io.systemd.Resolve`, `io.systemd.service` and `org.varlink.service`,
    and `userdb/io.systemd.Multiplexer` serves `io.systemd`,
    `io.systemd.UserDatabase` and `org.varlink.service`; (0.1.15) the
    resolver's stays, for NSS lookups (`nss-resolve` for host names),
    while the Multiplexer is no longer reachable for runs (the userdb
    folder isn't bound into the helper's unit, only into its view), and
    the
    `resolve/io.systemd.Resolve.Monitor` socket, a separate one, and
    `userdb/io.systemd.DynamicUser` are hidden. Of `io.systemd.service`'s
    methods, `Ping` and `GetLogLevel` answer any caller (harmless reads,
    measured); `SetLogLevel`, `GetEnvironment` and `Reload` change state
    or reveal it, and a root test checks that a runner is refused each
    of them (if `Reload` is not refused, the resolver socket is hidden
    too and the code PR says so). `InaccessiblePaths=` hides
    only a socket that exists when the helper starts, so the code PR
    also covers one that appears later; **a socket that later changes
    what it serves is Info for the code PR** (it is judged when the
    unit's list is made, so a check at install and upgrade is the
    place). The root tests try to start a transient unit through every socket
    left reachable, and to turn on linger and register a machine through
    the ones that offer those; each must be refused or unreachable, and
    one more resolves a host name as a runner, which must work. §9
    step 5's check (no linger file, no active `user@<uid>.service`) is
    the backstop for the rest. The unit text above shows the merged
    lines; any further line the checker needs in the helper's unit is in
    the checker's design note (§11.4).
  - **The capabilities** are the ones the helper uses: setting the uid
    and groups, owning and removing a run's files, and signalling a
    run's processes. A change to a non-zero uid clears them for the
    child.
  - **`NoNewPrivileges`** holds for the helper and everything it starts,
    the launcher's own `exec` and every program a run starts included.
    It doesn't stop the helper's own `setuid`, which is a capability,
    not a new privilege.
  - **Core dumps.** A crashed run's core holds its secret.
    - **The limit is 1** (`LimitCORE=1`, which sets the hard limit too,
      so a run can lower it but never raise it; chosen, measured). At a
      limit
      of 0 the kernel still hands the core to a piped `core_pattern`
      handler, and on Ubuntu 24.04 apport then wrote a report with it to
      `/var/crash` (measured). At 1 the kernel aborts the dump before any
      handler runs ("has RLIMIT_CORE set to 1, Aborting core"): apport
      wrote nothing, and with a plain file pattern no core file was
      written either (both measured).
    - **Said plainly: a run can lower its own limit to 0**, which needs
      no privilege (and many programs that handle secrets do it on
      purpose). Then a piped handler runs as root, outside the run's
      sandbox. So the limit protects only runs that leave it alone.
    - **The handler** (owner a, GC #15995). `install`, the helper at
      each start, and the helper before each `start` read
      `/proc/sys/kernel/core_pattern`:
      - accepted: systemd-coredump, and a plain file pattern, which
        writes nothing for a run, whose hard limit is 1. If the code
        PR's measurement shows systemd-coredump putting
        `COREDUMP_ENVIRON` in the journal for a run at a limit of 0,
        systemd-coredump is refused like apport;
      - refused: apport, and any handler `install` doesn't know, as are
        the socket forms of Linux 6.16 and later (`@`, `@@`) until
        measured. `install` says how to turn apport off: `sudo
        systemctl disable --now apport`, which sets `core_pattern` back
        to the plain `core` (measured on Ubuntu 24.04). The cost, said
        plainly: a stock Ubuntu desktop needs that one command first.
      - The helper refuses a `start` while the handler is one `install`
        would refuse.
    - **As a backstop**, slot cleanup (§9 step 4) looks in
      `/var/crash` and `/var/lib/systemd/coredump` for files the runner
      owns or that name its uid, and keeps the slot out of use, with
      `status` naming them, until an administrator removes them. The
      code PR measures systemd-coredump at a limit of 0 on Fedora,
      checking its journal entry (`COREDUMP_ENVIRON`, which for the
      `env` way is the secret) and not only the core file (§13).
  - **Devices.** `PrivateDevices=yes` gives runs only the pseudo-devices
    (`/dev/null`, `/dev/zero`, `/dev/full`, `/dev/random`,
    `/dev/urandom`, `/dev/tty` and the pseudo-terminals): a program
    run with a secret needs no hardware, and a device node is a way
    past the sandbox. So a program that needs a GPU or a USB device
    doesn't work here (said plainly; chosen).
  - **The run root is a tmpfs** of the helper's own namespace
    (`TemporaryFileSystem=`, 1 GiB for both slots; chosen). The `file`
    secret and the inputs are never written to disk, a crash leaves
    nothing (the mount goes with the helper's namespace), and no other
    process on the computer sees it. Said plainly: a tmpfs can be
    swapped out, so a secret can reach the swap device as any
    process's memory can. `install` probes whether the kernel takes
    `noswap` by mounting a small tmpfs with it (measured to work on
    6.8), adds it to the mount if so, and the secret stays in RAM;
    otherwise it leaves it out. `install --upgrade` writes the unit again
    for the running kernel. Booted into an older kernel than the unit
    was written for, the helper's mount fails and it doesn't start; the
    elevated `status` says so and that `install --upgrade` fixes it
    (chosen).
  - **`PrivateTmp=yes`** and **`TemporaryFileSystem=/dev/shm`** give
    every run of this pairing the helper's own `/tmp`, `/var/tmp` and
    `/dev/shm`, not the system's, so a run can't leave a file where the
    member's processes look. **`PrivateIPC=yes`** does the same for
    SysV IPC and POSIX message queues. The two slots share them (§9).
    Measured on systemd 255 (a fresh `/dev/mqueue`, private SysV
    objects); the code PR measures it on 252 too, the minimum, and
    `install` refuses a systemd where `/dev/mqueue` isn't private.
  - **`ProtectSystem=strict`** leaves runs only these writable places:
    the helper's `/tmp` and `/var/tmp`, `/dev/shm`, `/dev/mqueue`, and
    their own run folder. Everything else is read-only to them,
    `/var/crash`, `/run/lock` (made read only by its own line, below) and the
    cron and `at` spools included.
  - **`ProtectHome=yes`** means a run can't read `/home`, `/root` or
    `/run/user` at all. That agrees with A5.6 until `share` exists
    ("until then runs use `work/` only"). A member whose home is
    elsewhere (`/var/home` on Fedora's image-based systems, `/srv`, an
    NFS mount) would be readable, so `install` adds
    `InaccessiblePaths=-<home>` for the member's home from
    `/etc/passwd` whenever it is outside those (chosen; the `-` so an
    absent NFS or autofs home doesn't stop the helper), and the launcher
    checks it before each run (§8). `install --upgrade` reads the home
    again.
  - **Links in system paths** (Fedora's image-based systems link `/home`
    to `/var/home` and `/usr/local` to `/var/usrlocal`). A program's path
    and a `--run-path` folder are judged by their fully resolved path,
    each real folder up it checked as the `--run-path` rule does
    (AGENT-PLAN §4.9); the member may type either form, and the binding
    records what the connector resolved.

  The `share` card will need to lift `ProtectHome`, and
  `ProtectSystem`'s read-only view, for exactly the shared folders: a
  unit-level change, reviewed with it (§12), following A5.5a's rules
  for Linux. Each `share` then changes the unit and restarts the
  helper, which ends its runs. Under `ProtectSystem` a read-only
  folder gives `EROFS` to `faccessat2`'s `W_OK`, which that card must
  read as "not writable".
- **No `RestrictNamespaces=`** (chosen, measured). systemd's filter for
  it can't inspect `clone3`'s flags, so it blocks `clone3` outright:
  under `RestrictNamespaces=yes` a `clone3` call got `ENOSYS`, which
  would break `CLONE_INTO_CGROUP` (§8). The unit's own filter and
  `SystemCallErrorNumber=EPERM` leave `clone3` working (measured), and
  make a blocked call fail with `EPERM` rather than kill the program.
  Said plainly: a run can still create user namespaces, which reach
  more of the kernel; and with `@mount` blocked and `PrivateDevices`,
  sandboxing tools of their own (bubblewrap, rootless podman) don't run
  in a run. Said plainly too: systemd's nsresourced offers
  `io.systemd.namespace-resource.allocate-user-namespace` to any
  account (polkit `allow_any` yes, measured by the PR's reviewer), another
  way to a user namespace.
- **What a run shares with the member's processes, said plainly.** The
  network namespace, so loopback ports and abstract Unix sockets. The
  D-Bus system socket and systemd's private socket are not shared: the
  helper's unit hides them (§6, `InaccessiblePaths=`), so a run can't
  ask polkitd, logind or systemd over D-Bus. Systemd's Varlink sockets
  are the exception §6 says plainly, which the code PR hides in part. The
  two slots can reach each other the same ways, and pass descriptors over
  a Unix socket.
- **Per-run limits** (chosen): each run's cgroup gets `pids.max` 512 and
  `memory.max` 2 GiB. Past `pids.max`, `fork` fails with `EAGAIN`; past
  `memory.max`, the kernel's out-of-memory killer ends a process in
  that cgroup. Either way the slot is cleaned as for any end.
- **Shared space, said plainly:** the run root's 1 GiB tmpfs and the
  helper's `/tmp` are shared by both slots, so one run can fill them.
  The other slot's next run then fails to start (its folder or input
  can't be written) and is refused with `run_failed`.
- **If the helper is compromised, said plainly:** it is root, and root
  can unseal the pairing's key (§5). Its small size, its own review and
  its sandbox are what stand between a run and that.
- **Who may talk to it.** The socket's mode admits root and the
  connector's group. The helper then checks `SO_PEERCRED` and accepts
  only the configuration's connector uid. It serves **one connection
  at a time**: the service's. A second one is refused while the first
  is open.
- **What it trusts.** Only its root-owned configuration
  (`service.json`) and the kernel. At start it checks:
  - the file is root-owned with no group or other write, in root-owned
    folders;
  - each runner uid is the uid of the user `vettid-r-<h>-<slot>`;
  - none is 0, the member's or the connector's, the two differ, and
    neither is in an administrator's group (§11.3) or a group §2 keeps
    apart, nor has a sudo, `doas` or polkit grant (§11.3, checked at
    each start).

  Any failure stops it, and `status` says why. It never takes a uid,
  a path, a program path or an environment of its own from the
  connector. It never starts anything as root for a run; the one root
  program it runs is `sudo` (and `cvtsudoers`), for the administrator
  checks (§11.5). The package check runs in a different unit, the
  policy check's oneshot (§2, §11.4).
- **Its own start** is checked as the service's is (§3): exactly one
  descriptor from `LISTEN_FDS` and `LISTEN_PID`, a listening `AF_UNIX`
  stream socket bound to `/run/vettid-runhelper/<n>.sock`.
- **At its start** it first ends every process of both runners (§9,
  steps 1 and 2), and only then runs the rest of the cleanup, so
  nothing still running can write again behind it. Its run root is a
  fresh tmpfs at each start, so nothing a crash left is there
  (AGENT-PLAN §4.9, the run's own directory). Only then does it take a
  connection.

## 7. The helper's protocol

Messages are frames over the helper's socket: a 4-byte big-endian
length (at most 1 MiB), then one JSON object with a `type`. Every
message after `start` names its run (`run`, the same 32 hexadecimal
digits), and a message whose `run` isn't a run of that connection, or
is another slot's, is refused (chosen). `start` and `check` bring a new
`run`; `check`'s is used only for its `admin` answer, holds no slot, and
is refused if it repeats one the connection used. Descriptors travel with
`SCM_RIGHTS` only on `start` (connector to helper) and `outputs`
(helper to connector).

| From | Message | Fields | Descriptors |
|---|---|---|---|
| connector | `start` | `v` (1), `slot` (1 or 2), `run` (32 hex digits), `argv` (`argv[0]` the resolved path), `env` (`NAME=value` strings), `cwd` (absent for `work/`, or a cleaned absolute path), `secret_file` (true for the `file` way), `inputs` (names, A3.10d) | the program's sealed memory file; standard input, output and error; with `secret_file` a sealed memory file holding the value; one sealed memory file per input |
| connector | `check` | `run` (a fresh 32-hex id, for a proxy's opening, §11.3); answered with `admin` only, never `error`, and accepted while both slots are busy | — |
| helper | `admin` | `run`, `at`, `result` (`admin`, `clear` or `not_checked`), `reasons` and `reported` (fixed codes, §11.3) | — |
| helper | `cwd` | `run`, `final` (the folder's path from the held descriptor), `writable` (bool) | — |
| connector | `go` | `run`, `final` (the path it approves, as the helper sent it) | — |
| connector | `refuse` | `run` | — |
| helper | `started` | `run` | — |
| helper | `exited` | `run`, `code` or `signal` (0.1.9: also `signal` `KILL` for a run ended at once, sent after `error hidden_path`, whether or not the program was seen to end) | — |
| connector | `terminate` | `run` | — |
| helper | `outputs` | `run`, `files` (names), `dropped` (`{name, reason}`) | one sealed memory file per file in `files` |
| connector | `collected` | `run` | — |
| helper | `ended` | `run`, `clean` (bool), `reason` when false | — |
| helper | `error` | `run` when it concerns one, `code` (a short, fixed code) | — |

- **`admin` comes first.** After `start`'s checks and before it makes
  anything, the helper makes the administrator checks (§11.1) and sends
  their result. Unless it is `clear`, it then sends `error` with the
  code `member_is_admin` (0.1.9, as built: `service_account_admin` when
  only the service accounts' own are the cause) and ends the run as for
  `refuse`. The connector keeps the result: `admin` applies to every
  tool until a later check is `clear` (0.1.9, as built: a
  service-account-only `admin` blocks runs and proxies); `not_checked`
  refuses that run only (§11.3; 0.1.9, as built: only when its reasons
  are `checker:` codes alone, or include a `hidden:` reason and otherwise
  only `checker:` codes or build holds. Any other `not_checked`, a build
  hold without a `hidden:` reason included, also refuses the next run
  starts and proxy openings for a minute without a new check,
  AGENT-LINUX-CHECKER §8).
  (0.1.9, as built in #141: **a second `admin` can follow `go`.** Just
  before the program starts, the helper checks the hidden paths once
  more, AGENT-LINUX-CHECKER §8. If that check refuses and nothing has
  showed through (the watches not whole, say), the helper asks the
  administrator check again, sends its result as another `admin` (an
  `admin` result stays), and then `error` with the code that result
  gives (`member_is_admin` or `service_account_admin`); it ends the run as for `refuse`. If something has
  showed through, it sends `error` with `hidden_path` and no `admin`,
  after ending the run's cgroup at once. For a run that is going when
  something shows through, the helper sends `error` with `hidden_path`,
  then `exited` with the signal `KILL`, then, after the cleanup,
  `ended`.)
- **One more helper code** (0.1.15; chosen; not in the spec): `error`
  with `kept_socket` before a run started, when a resolver socket that
  `install` kept is there and is not a socket, is a link, or can't be
  looked at (§6). It is refused as `admit` refuses: a new id gets the
  error and a clean `ended`; an id that belongs to a run still going
  gets the error only, and that run goes on.
- **`go` names what it approves.** The helper starts the program only
  if `go`'s `final` is exactly the `final` it sent for that run;
  otherwise it ends the run as for `refuse` (chosen). So a `go` meant
  for one slot's folder can't start the other slot's run.
- **Receiving descriptors.** With `MSG_CMSG_CLOEXEC`, and only with a
  frame's first byte: descriptors that arrive with any other read are
  closed and the connection is ended. A message whose control data was
  cut short (`MSG_CTRUNC`), or with more or fewer descriptors than its
  fields name, is refused. On any refusal or error every received
  descriptor is closed.
- **What the helper checks on `start`, before it makes anything:**
  - `slot` is 1 or 2, and that slot is free (its last run `ended` with
    `clean` true);
  - `run` matches `^[0-9a-f]{32}$`, and no folder of that name exists;
  - the program's descriptor is a memory file whose `F_GET_SEALS`
    succeeds with all four seals, and on Linux 6.3 and later with
    `F_SEAL_EXEC` too, so its mode can't change (AGENT-PLAN 0.1.18
    §4.9 adds it to the connector's seals where the kernel has it); at
    most 512 MiB; starting with the ELF magic. The `/memfd:` name in its
    link is chosen by the connector, so it proves nothing;
  - the program's memory file can be executed by the runner (its mode
    has `S_IXOTH`, since the runner is "other" to it; one made with
    `MFD_NOEXEC_SEAL` can't be);
  - the secret's and each input's descriptor is a sealed memory file:
    the secret at most 64 KiB (chosen), the inputs within A3.10d's caps;
  - each input and output name is **one path element** of at most 255
    bytes: not empty, not `.` or `..`, and with no `/`, `\`, `:` or NUL
    (A3.10d's flat names). The helper checks them itself, as it trusts
    no path from the connector;
  - the standard streams are pipes, or `/dev/null` (character device
    1:3);
  - `cwd`, if present, is absolute with no empty, `.` or `..` element,
    and not under `/tmp`, `/var/tmp` or `/dev/shm` (chosen: in a run's
    view those are the helper's own folders, §6, not the member's, so a
    path there would name another folder than the one approved; it's
    `cwd_not_allowed`);
  - `argv`, `env` and the input names within the connector's own caps
    of AGENT-PLAN §4.9, as a backstop.

  It passes `argv` and `env` on to the launcher unchanged (§8) and never
  reads them for meaning or adds to them. It never logs a frame,
  `argv`, `env`, `cwd` or a name, since `env` carries the secret for
  the `env` way (note §3).
- **How the helper reaches files** (chosen). It holds a descriptor of
  the run root. To reach anything below it, it opens the parent folder
  with a walk of its own, one element at a time with `openat` (below),
  then:
  - makes a file with `openat` (`O_CREAT|O_EXCL|O_NOFOLLOW`) on that
    descriptor, and a folder with `mkdirat` (which fails with `EEXIST`
    by itself);
  - removes with `unlinkat` (`AT_REMOVEDIR` for a folder).

  Each name is one element, and neither call follows a final link. It
  sets owners and modes with `fchown` and `fchmod` on a descriptor it
  opened that way, never by name. Nothing is reached by a path a run
  could change, and no name can climb out.

  **The walk is per element, not `openat2`** (chosen; 0.1.6, GC #29356
  and #29357). `RestrictSUIDSGID=yes` (§6) makes systemd's system-call
  filter answer `ENOSYS` to `openat2` (measured on systemd 255), and
  the unit keeps the option. A walk with `openat` has the guarantees of
  `openat2` with `RESOLVE_BENEATH|RESOLVE_NO_SYMLINKS` only if:
  - every component is opened with `O_NOFOLLOW`, so a link at any depth
    is refused (a component it only walks through is opened
    `O_PATH|O_DIRECTORY|O_NOFOLLOW` together, since `O_PATH|O_NOFOLLOW`
    alone would open a link itself), and each step holds the descriptor of
    the one before, never a name, so a component swapped for a link
    between two steps is refused at its own step;
  - `.`, `..` and empty components, and an absolute component after the
    root, are refused;
  - a component on another device than the one before it is refused, by
    comparing `st_dev` with the parent's (kept from the code, GC #29357:
    "your device compare stays"; the earlier text had no such check).
    **Said plainly:** that is weaker than `RESOLVE_NO_XDEV`, which also
    refuses a bind mount of the same file system, and a compare of
    `st_dev` can't see one. The walk rests on the helper's mount
    namespace being one a run can't change (`@mount` is blocked and a run
    holds no capability), so a run can't make such a mount.

  The code PR tests a link at each depth, a `..` escape, and a
  component swapped for a link between two steps.
- **What the helper makes**, as AGENT-PLAN §4.9 and note §3 have it,
  on the run root's tmpfs (§6): the run's folder `<run root>/<slot>-<run>/`
  (chosen name), owned by the slot's runner, 0700, holding:
  - `home/` (for `HOME`) and `tmp/` (for `TMPDIR`);
  - `work/`, the default `cwd`, with `work/in/` (root:runner, 0750) and
    its files written from the input descriptors (root:runner, 0440),
    and `work/out/` (0700). The run can read its inputs but not change
    them. Since it owns `work/`, it can rename `in/` and put another
    folder there, which only changes what it reads itself (said
    plainly);
  - `secret/` (0700), and with `secret_file`, `secret/value` (0600),
    written from the descriptor. The helper keeps that file's
    descriptor, overwrites the file through it at the end (wherever a
    run moved or linked it), and then removes the run's folder. On the
    tmpfs it never reaches the disk (see §6 on swap).

  The paths follow from `<n>`, the slot and `run`, so the connector
  builds `HOME`, `TMPDIR`, (0.1.2) `VETTID_IN` and `VETTID_OUT` (only
  for a run with non-empty `inputs` or an `output`, VAULT-MESSAGING
  §10.11), the secret's variable and `{secret_file}` in `env` and
  `argv` itself. Two of these
  depart from AGENT-PLAN §4.9's minimal environment, which copies them
  from the connector's environment, and the owner accepted both:
  - `USER` and `LOGNAME` are the runner's name (owner a, GC #15969),
    since the connector's would name the connector's account;
  - `HOME` is the run's own `home/` (owner a, GC #15978), since the
    connector's is `/nonexistent`.

  The helper adds nothing.
- **Order.**
  1. `start`.
  2. The launcher (§8) opens the folder, and the helper sends `cwd`.
  3. On a `go` that matches, the program starts and the helper sends
     `started`. On `refuse`, or a `go` that doesn't match, nothing runs
     and the run ends (from step 5).
  4. `exited` when the program's own process ends.
  5. Once every process of the run is gone (§9, steps 1 and 2), the
     helper collects the outputs the request named:
     - it first checks that the run's folder, `work/` and `work/out/`
       are still the runner's with no group or other bits. A run that
       opened one of them up could have let the other slot's run write
       there, and that run may still be running; then every output is
       dropped (`owner`), and the slot is used again only once the whole
       folder is removed (step 7);
     - it opens each name relative to `work/out/`, with the per-element
       walk above and `O_RDONLY|O_NONBLOCK|O_NOFOLLOW|O_NOCTTY`, so a FIFO or
       a device can't block it, and `fstat`s it. It keeps only regular
       files owned by the slot's runner with a link count of 1. A FIFO,
       a socket or a device is dropped with a new reason, `type`, which
       A3.10d's set (`size`, `link`, `owner`, `binding`, `missing`)
       needs (§12);
     - it **copies** each kept file into a new memory file, counting the
       bytes it copies against the caps (a file that grows past them is
       dropped, `size`), and seals it (the lead's call). It sends those
       in `outputs`, never a descriptor of the run's own file, which a
       descriptor the run passed elsewhere could still change.

     With no `output`, `files` is empty. If step 2 of §9 failed, every
     output is dropped. So is every output of a run the time limit
     ended (`terminate`, below): the connector doesn't copy its files back,
     and the tool's answer says `timed_out` and gives a fixed notice that
     they weren't copied, since a partial file could look complete (fail
     closed; the lead's call c on A3.8b, GC #29118 in thread #1002,
     decided for both systems and not built on either). The notice's text
     and the `dropped` reason, if the helper reports one, are the code
     PR's to name; AGENT-PLAN's §4.9 line for it is still owed, and its
     tool text lists no such reason yet. Whether the helper also skips
     collecting them is the code PR's.
  6. The connector reads and redacts them, then sends `collected`.
  7. The helper runs the rest of the cleanup, and sends `ended`.
- **`terminate`** (the connector's time limit, AGENT-PLAN §4.9): the
  helper freezes the run's cgroup, sends SIGTERM to every process in
  it, thaws it, and after 5 s writes `cgroup.kill`.
- **When the connection closes** (the service stopped or crashed), the
  helper kills every run of that connection (`cgroup.kill`) and cleans
  up, dropping any outputs. So a run ends with the service, as note §5
  ("Runs outlive a crash on macOS") says of a systemd unit.
- **What a compromised connector can do, said plainly.** It holds the
  key and the state. Through the helper it can run any ELF it likes as
  either runner, with any `argv` and `env`, in any folder a runner can
  open. It has no way through the helper to root, to any other uid, or
  to another pairing's runners: the helper starts nothing as root,
  reads the runner uids only from root's configuration, and serves only
  its own pairing.

## 8. Starting a run: the launcher, `cwd`, and the program

The helper starts **the launcher**, `vettid-agent run-launcher`, from
the root-owned program folder, as the slot's runner:

- **The start.** Go's `SysProcAttr`:
  - `Credential` with the runner's uid and gid, and the supplementary
    groups reset to none;
  - `Setsid`, so there's no terminal;
  - `UseCgroupFD`, so `clone3` places the child in the run's cgroup
    atomically (§9). There is no moment in which it runs outside it.

  The launcher's environment is empty. Its descriptors are the run's
  standard streams (0, 1, 2), the program's memory file (3), and a
  socket pair to the helper (4). `NoNewPrivileges` already holds for
  every thread, inherited from the helper's unit (§6).
  - **Placement is confirmed.** Before it sends `cwd` on to the
    connector, the helper reads the launcher's `/proc/<pid>/cgroup` and
    checks it names the run's cgroup. A `clone3` that is refused (an
    `ENOSYS` from a seccomp filter, say) is an error that fails the run;
    the helper never falls back to a plain fork and a later move.
  - **Securebits need no change.** The helper doesn't set
    `SECBIT_KEEP_CAPS` or `SECBIT_NO_SETUID_FIXUP`, so the change from
    uid 0 to the runner's clears the child's permitted and effective
    capabilities, as §6 relies on.
- **The launcher, in order** (on one OS thread: `runtime.LockOSThread`
  first, since Linux keeps `no_new_privs` and the session keyring per
  thread; the steps below and the `execve` all run on it):
  1. `prctl(PR_SET_NO_NEW_PRIVS)` (the unit set it already; setting it
     again costs nothing, and step 5 checks it on this thread); then
     `keyctl(KEYCTL_JOIN_SESSION_KEYRING, NULL)`, so the run has a
     session keyring of its own (§6). A failed join (for
     example `EDQUOT` on the runner's key quota) fails the run.
  2. Receives `cwd` (or `work/`'s path), `argv` and `env` from the
     helper. It checks that the member's home, if `install` made it
     inaccessible (§6), can't be opened, and fails the run otherwise
     (an autofs or NFS home that mounted after the helper started
     would otherwise be readable).
  3. Opens the folder **as the runner**, one element at a time from
     `/`: `openat(…, O_PATH|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC)`. A link
     anywhere in the path, or a folder above it that the runner can't
     search, fails the open (0.1.17: "`O_DIRECTORY|O_NOFOLLOW` at each
     element").
  4. Checks the held folder itself with `faccessat2(fd, "", X_OK,
     AT_EMPTY_PATH|AT_EACCESS)`: an `O_PATH` open doesn't check search
     permission on the last element, and the `fchdir` below would
     otherwise fail after the go. Then it reads:
     - the **final path from the descriptor** (`readlink` of
       `/proc/self/fd/<fd>`, not `realpath` on the name);
     - whether the runner may write there (`faccessat2(fd, "", W_OK,
       AT_EMPTY_PATH|AT_EACCESS)`, the "read only" check of 0.1.17).

     It reports both to the helper, which sends `cwd`. `ENOSYS` from
     `faccessat2` fails the run; it never falls back to `faccessat`.
  5. On the service's `go` only:
     - `fchdir` on the held descriptor, then it closes that and the
       helper's socket;
     - it marks every descriptor above 2 close-on-exec
       (`close_range(3, ~0U, CLOSE_RANGE_CLOEXEC)`), the memory file
       included;
     - it checks `prctl(PR_GET_NO_NEW_PRIVS) == 1` on the same thread;
     - then `execve("/proc/self/fd/3", argv, env)`.

     For an ELF file the kernel opens the image before it closes the
     close-on-exec descriptors, so this works. A script couldn't, and
     scripts are refused anyway (AGENT-PLAN §4.9).
  6. On `refuse`, or any failure, it exits non-zero without starting
     anything.
- **What the program inherits:**
  - only descriptors 0, 1 and 2, the run's standard streams; the code
    PR tests this (A5.6);
  - only the connector's environment;
  - its own session and no terminal;
  - `no_new_privs`, the helper's private keyring mode and core limit,
    and none of the helper's capabilities.
- **Said plainly.** A member folder as `cwd` fails at step 3 until the
  `share` card exists: the runner can't search `/home` (§6), so it is
  `cwd_not_allowed`, as AGENT-PLAN §4.9 says for a folder not shared.

## 9. A run's cgroup, its end, and slot cleanup

- **The cgroups.** The helper's unit has `Delegate=yes`, so the helper
  owns its subtree (cgroup v2).
  - At start the helper moves itself into a leaf, `<unit>/supervisor`
    (the "no internal processes" rule; on systemd 254 or later
    `DelegateSubgroup=supervisor` does it).
  - It makes `<unit>/run-<slot>` fresh for each run and opens it for
    `UseCgroupFD`.
  - A runner can't move a process out, since it can't write any
    `cgroup.procs` (AGENT-SEPARATE-ACCOUNT §2, "each run is its own
    cgroup").
- **The end of a run.** When the program's own process exits, the
  helper sends `exited`, then writes `cgroup.kill`, which ends every
  process left in the run's cgroup, a `setsid nohup` daemon included.
  It waits for `populated 0` in `cgroup.events` (at most 10 s; chosen),
  then removes the cgroup.
- **A run ended at once** (0.1.9, as built in #141; a hidden path showed
  through, AGENT-LINUX-CHECKER §8). The helper freezes the run's cgroup
  (a freeze that fails does not stop the kill) and writes `cgroup.kill`.
  **If that write fails**, it ends each process listed in `cgroup.procs`
  as `Terminate` does, by cgroup, not by uid as step 2 below does: for
  each pid it opens a pidfd, reads `/proc/<pid>/cgroup`, and signals
  `SIGKILL` through the pidfd only if that names the run's own cgroup.
  It skips pid 1, an entry that is not a number, and any pid whose pidfd
  can't be opened (such a pid is not signaled and counts as left if it is
  still listed), and never signals a bare pid. It reads the list again
  every 20 ms, for at most 50 rounds (about a second), until it is empty;
  a read error on `cgroup.procs`, or any pid still listed after the last
  round (one not in the run's cgroup included), is an error. A pid not in
  the run's cgroup is skipped, not signaled; if a later scan finds the
  list empty, the fallback has succeeded.
  **The unkillable mark** is the helper's own flag, set once a run that
  was ended at once can't be shown to have ended. It is set in two cases.
  - **The kill and the fallback both fail.** The mark is set at once,
    unless `cgroup.events` says the cgroup is gone (below): the run's
    own end removes the cgroup's folder before it marks the cgroup
    closed, so a kill in between finds the files gone. A failed kill
    alone, an ENOENT from `cgroup.kill` or `cgroup.procs` included,
    never lifts the mark. The run's end then skips the wait for the
    program, the emptiness check and the closing of the cgroup, so it
    takes no time for them.
  - **The kill works, but the cgroup is not empty.** The check for
    `populated 0` takes up to 10 s. A cgroup that is gone or already
    closed counts as ended. Otherwise a timeout, or any other error (a
    `cgroup.events` with no `populated` line, or one that can't be
    opened or read, say), fails the check; failing sets the mark, and
    only the closing of the cgroup is skipped. For a run that is going,
    the end first waits for the program, up to 10 s, but only if it has
    not been waited for and the mark is still clear; the watcher that
    ends the run checks the cgroup at once, as does a run ended while
    starting or at the last check.
  **Gone** means that `cgroup.events` is not there: ENOENT at its open,
  or, for the folder the helper's own descriptor still holds, ENODEV at
  its read (or, in a narrow race, at its open). A removed cgroup takes
  no new process, and the kernel doesn't remove one with a process in
  it. For a folder the helper doesn't hold, ENODEV is an error like any
  other, and a failed kill counts a cgroup as gone only for a folder it
  holds (chosen).
  **The log line.** Each case logs one line with `code=hidden_path` and
  `result=`, a fixed word for why, never an error's text
  (AGENT-SEPARATE-ACCOUNT §3 "Logs"; the words chosen): `populated`
  (still populated after the wait), `events_open_failed`,
  `events_read_failed`, `no_populated_line`, `kill_failed` (the kill
  and the fallback failed and `cgroup.events` was read), or `other` for
  any other failure.
  Whenever the mark is set, a run's end with a cgroup leaves the cgroup
  and reports the cgroup reason, so that slot is out of use; the cleanup
  of step 2 and after still runs. The mark is the helper's, not the
  run's: a run of the other slot that ends afterward, by any way, and
  has a cgroup, is also reported unclean, even if its own kill worked. A
  start refused before it made a cgroup has none, and can still report
  clean. When its connection is done the helper exits 1. When its
  process exits, the unit's stop (`KillMode=control-group`: `SIGTERM` to
  what is left, `SIGKILL` after the stop timeout, which the unit leaves
  at systemd's default) ends the rest, as it does after any exit; here
  that is a hope, not a promise, since the helper's own kill failed.
  Exit 1, not 0, makes `Restart=on-failure` start the unit again after
  `RestartSec=5`; that start counts toward the thirty in sixty of §6,
  which bounds the restarts. Ending what is left is best effort.
- **The sweeper.** Some cleanup can only be done as the runner: another
  uid's SysV IPC objects need `CAP_IPC_OWNER`, which the helper doesn't
  hold, and a user keyring belongs to its uid. So the helper starts
  `vettid-agent run-sweeper` as the slot's runner, the same way it
  starts the launcher, in a fresh cgroup of its own (chosen). On one
  locked OS thread, as the launcher does, it joins a new session
  keyring and sets `PR_SET_DUMPABLE` to 0 first; a failed join keeps
  the slot out of use. It has
  30 s (chosen); if it hasn't exited 0 by then, it is killed and the
  slot stays out of use. The helper never trusts its exit code alone:
  each step below is confirmed by the helper's own reading.
- **Slot cleanup** comes before `ended`, and the slot is used again only
  when every step succeeds (Q6 a):
  1. The run's cgroup is empty and removed.
  2. **No process of the runner is left anywhere.** The helper scans
     `/proc` (0.1.6, GC #29427; not `kill(-1)`): it reads the `Uid:`
     line of every `/proc/<pid>/status` for the runner as real,
     effective, saved or file-system uid. It sends `SIGKILL` to each
     process whose real or saved uid is the runner's, through a pidfd
     it opened first, after reading the uid again from that process
     (never by a bare pid, which could name another process by then),
     and scans again. It repeats, at most 5 rounds (chosen), until a
     scan finds none; a process that vanishes during a scan is skipped,
     and a `/proc` that can't be read keeps the slot out of use. The
     helper, not the sweeper, makes this step (an earlier text had the
     sweeper call `kill(-1, SIGKILL)`). A process that has the runner's
     uid only as its effective or file-system uid is not killed: a run
     can't make one (`no_new_privs` keeps setuid programs from gaining
     their uid), so one found there is another program's doing, the
     helper doesn't kill it as root, and the slot stays out of use,
     with `status` naming it.
  3. **What the run's uid owns in the kernel goes.** The sweeper:
     - removes every SysV shared memory segment, semaphore set and
       message queue whose owner **or creator** is the runner
       (`IPC_RMID`; a run can give an object to another uid with
       `IPC_SET` and still remove it as its creator). The helper
       unlinks the POSIX message queues the runner owns in
       `/dev/mqueue`, and confirms by reading
       `/proc/sysvipc/{shm,sem,msg}`, which list both, that none is
       left. **An object it still finds keeps the slot out of use**, as
       merged (vettid-agent `cleanup_linux.go`, whose header comment
       still says the sweeper doesn't remove SysV objects: stale);
     - clears its user and user-session keyrings (`@u`, `@us`) and
       invalidates its persistent keyring. A key a run cached there
       (a Kerberos `KEYRING` cache, say) would otherwise be there for
       the next run of the slot, another item's run steered by the
       agent.

     The helper starts the sweeper only when step 2 found no process
     (one still there could add keys behind it, and the slot is out of
     use already). Then the sweeper exits, and step 2's scan runs
     again.
  4. **Files.** The run's folder is removed from the run root's tmpfs
     (§6). Every file the
     runner owns in the helper's `/tmp`, `/var/tmp` and `/dev/shm` (§6)
     is removed, by a walk that opens only folders
     (`O_DIRECTORY|O_NOFOLLOW`) and removes files with `unlinkat`,
     never opening one, so a FIFO can't block it. The other slot's run
     shares that `/tmp` and could move such a file behind the walk, so
     the walk runs again, and a file of the runner still found keeps
     the slot out of use. These are the only places outside its folder
     a run can write (§6). It also looks in `/var/crash` and
     `/var/lib/systemd/coredump` for a crash report or core of the
     runner (§6, "Core dumps"), which keeps the slot out of use.
  5. **Jobs:** a check only. A run can't make a cron or `at` job: the
     spools are read-only to it, and `crontab` and `at` are setgid or
     setuid programs that run under `no_new_privs` but gain no group or
     uid, and `cron.deny` and `at.deny` list the runner as well
     (`install`; a `cron.allow` that exists overrides them). It can't
     make a systemd user timer either, since a runner never has a user
     manager: it has no login, and it can't turn linger on, because the
     helper's unit hides the system bus and systemd's private socket
     from every run (§6, `InaccessiblePaths=`). **0.1.6 corrects the
     reason.** Before, this step rested on "a member can't linger"; that
     was false. systemd's polkit action
     `org.freedesktop.login1.set-self-linger` is `allow_any=yes`
     (checked on systemd 262.2), so any account may call
     `SetUserLinger` for itself over the bus, and a lingering account
     gets a `user@<uid>.service` outside the run's cgroup and sandbox
     that can keep a secret past the run (GC #29427, Fable's finding
     on vettid/vettid-agent#125). What keeps a runner from lingering is
     the hidden bus, not polkit; the code PR's root tests attempt
     `SetUserLinger` and expect refusal, and show the helper itself
     can't reach `/run/dbus`.

     The helper confirms there is no crontab, no `at` job, no linger file
     and no active `user@<uid>.service` for the runner. If any is found,
     the slot stays out of use and `status` says what was found and the
     command that removes it. This **departs from A5.6**, which says
     such jobs "are removed", and the owner accepted it (owner a, GC
     #15969): the helper can't write the spools without making them
     writable to every run too (its sandbox is theirs, §6), and a run
     can't make one in the first place.

  A step that fails, or a process still there after the second scan,
  keeps the slot **out of use**. `ended` says `clean: false` with the
  step, the connector's `status` says so (the tool's text is in
  AGENT-PLAN §11), and the helper tries the cleanup again at its next
  start and at the service's next connection (chosen).
- **Said plainly.**
  - The two slots share the helper's `/tmp`, `/var/tmp`, `/dev/shm` and
    IPC namespace, so a concurrent run of the other slot can read a
    world-readable file or object one run leaves there before it ends.
    A run's own `TMPDIR` and `HOME` are in its own 0700 folder, which
    the other can't read.
  - A run has the network, as a run does today.
  - A run can read anything on the computer that is readable by every
    user, outside `/home`.

## 10. The stub on Linux

`vettid-agent mcp --name <n>` and the elevated commands use §3's checks
and nothing else.
- The stub reads no configuration on Linux, so A3.10a's
  `config_refused` doesn't arise there (chosen).
- The elevated commands run as `/usr/bin/sudo
  /usr/local/libexec/vettid-agent/vettid-agent <command>`, both by
  absolute path (AGENT-SEPARATE-ACCOUNT §5). Run that way they connect
  as uid 0, which the service admits for `pair`, `forget` and `status`
  only.
- **Joining the member group takes a new login.** Until the member logs
  in again after `install`, their processes don't hold `vettid-m-<h>`.
  Their `connect` then fails with `EACCES`, which the stub answers with
  A3.10a's "can't open the channel" text. `install` says to log out and
  in again, and the README says it too (chosen).

## 11. `member_is_admin` on Linux (owner a, GC #16214, #16258 and #16331)

On Windows the service gives no tools to a member whose token holds
Administrators (`member_is_admin`, owner decision a, GC #15862): the
connector's own account protects its keys only from a standard account.
On Linux only root can read the connector's keys (§5), so the question
is whether code running as the member can become root on its own. On
Windows it can, from a split-token administrator, since User Account
Control is not a security boundary. On Linux, `sudo` and polkit asking
for the member's password is one. So the owner chose (a on GC #16214,
replacing a on #15946): **the member is an administrator when its
account can become root without a password, or reach what the keys or
that password pass through.** A member in `sudo`, `wheel` or `admin`
whose `sudo` asks for its password keeps its tools.

**Every check fails closed.** A check that can't be completed (a file
that can't be read, an answer that can't be parsed, a program that fails
or takes too long, an entry or a module the code doesn't know) never
admits the member: it is told as "could not check <what>", naming the
file, entry, module or service, never as a reason the member doesn't
have.

### 11.1 What makes the member an administrator

Any of these:

- **uid 0** (the member's own is refused at `install` in any case,
  §11.3). Another account with uid 0 counts when its password is empty
  (the next item); with a password or locked it is reported, since
  `su` to it asks for that password;
- **a refusing group**, which gives root, or what root reads, with no
  prompt:
  - `docker`, `lxd`, `incus-admin`, `libvirt`, `libvirtd`, `microk8s`,
    `snap_microk8s` and Fedora's `mock` (a container, VM or build-root
    manager can mount the host's disk or run as root);
  - `empower` (recent systemd: polkit says yes to every action for it;
    counted wherever it exists);
  - `disk` (raw access to the disk) and `kmem` (the kernel's memory);
  - `shadow` (the password hashes), `input` and `uinput` (every
    keystroke read or typed, the `sudo` password included; owner a, GC
    #16258);
  - `src` (Debian: it can write `/usr/src`, which root's builds use);
  - the `root` group, gid 0, whatever its name;
  - `staff`, when it can write `/usr/local`, `/usr/local/bin` or
    `/usr/local/sbin` (Debian before 12: early in root's `PATH`). Root
    code decides it from those folders' group and mode; the service's
    own group check doesn't list it (§11.3);
- **an empty password**, judged as `pam_unix` reads the fields (0.1.6;
  the earlier text read `/etc/passwd` only "with no `shadow` line", and
  missed `alice::1000:…` with a `shadow` line, where `nullok` and a
  sudo rule give root without a password; a finding on
  vettid/vettid-agent#126). `pam_unix` reads the `shadow` line only when
  the account's `/etc/passwd` password field is `x` or `##<name>`, with
  `<name>` the account's own name (and `*NP*`, NIS+'s marker, also reads
  it). So
  the password is empty when:
  - the `/etc/passwd` field is empty, whenever it is empty, with or
    without a `shadow` line (`shadow` is then not read); or
  - the `/etc/passwd` field is `x` or `##<name>`, and the password field
    of the account's `/etc/shadow` line is empty (not `!`, `*`, `!!` or
    a `!` before a hash, which lock it).

  A `/etc/passwd` field that is anything else is that field's own
  password, which isn't empty.

  The member's, root's and that of any account whose password `sudo`
  asks for (`targetpw`, `runaspw`) count; so does, while a stack of
  `su` or `sudo` takes an empty password (`pam_unix`'s `nullok`,
  Ubuntu's default), that of any account that is uid 0, in a refusing
  group, holds a sudo or `doas` rule, or is one of polkit's
  administrator identities. Only when another account has an empty
  password does the checker read the `addAdminRule` calls in the rules
  folders (the one place this note reads polkit's rules rather than
  asking polkitd), taking the `unix-user:` and `unix-group:` strings they
  name, and, failing
  closed, every member of `sudo`, `wheel` and `admin` (for whose empty
  password counts only; it doesn't make those groups refusing). An
  `addAdminRule` whose return isn't a literal list of strings (built
  from a variable, a concatenation or a call) is then "could not check
  <file>"; §13 tests the stock files; Another account's empty
  password is reported (the lead's call, GC #16374);
- **a sudo rule or setting that asks for no password** (§11.2): any
  rule that applies to the member, directly, through a group, a
  netgroup or `ALL`, **for any host**, tagged `NOPASSWD` or with
  `!authenticate` in its options, **whatever its command and whatever
  user it runs as** (the lead's call, GC #16219: judging which commands
  are safe is open-ended; a rule for a package manager, `systemctl` or
  an editor reaches root through hooks, units or a shell escape). A rule
  for another host counts because a member who can set the host name or
  address (a stock polkit grant, §11.4) can make it apply. Also:
  `exempt_group` naming one of the member's groups; a `timestampdir` or
  `timestampowner` the member can write or is; a negative
  `timestamp_timeout`, or one above a day (chosen: after one use, `sudo`
  doesn't ask again for that long); a policy plugin in `/etc/sudo.conf`
  other than `sudoers_policy`;
- **a `doas` rule with `nopass`** for the member or one of its groups,
  where a setuid `doas` is installed (chosen);
- **an authentication stack that can succeed with no password** (the
  walk below);
- **a polkit action granted without a password** (§11.4; owner a, GC
  #16331);
- **a root service the member can command** (chosen): a socket the
  member's access probe (§11.5) can connect to, links resolved (so
  `/run/docker.sock` pointing at Podman's is Podman's): Docker's (also
  through an access list or a `daemon.json` group), rootful Podman's,
  containerd's, LXD's and Incus's administrator socket. libvirt's isn't
  probed: its sockets are open to every user by design, and
  `org.libvirt.unix.manage` decides (§11.4); a Kubernetes administrator's configuration it can
  read (`/etc/kubernetes/admin.conf`, `/etc/rancher/k3s/k3s.yaml`); and
  a snapd login in the member's `~/.snap/auth.json`, and a Kubernetes
  configuration in its `~/.kube/config` holding a local cluster's
  administrator credentials (both read by `install` and the elevated
  `status` only: the helper can't see home folders, §6, so at a run
  start these keep the last result);
- **an input the checks read that the member can change:** any file of
  §11.5 (the `sudoers` files and their includes, `sudo.conf`,
  `doas.conf`, the PAM files, every polkit folder polkitd reads and the
  old `.pkla` folders (`/etc/polkit-1/localauthority`,
  `/var/lib/polkit-1/localauthority`), the allowed helper programs,
  `pacman.conf` with the files it includes, and the package databases,
  §11.4) that isn't root-owned (or, for the polkit rules folders, owned
  by polkit's own account), or that the member or every user can write, or
  whose folder they can.

**The authentication stack walk.** The `auth` lines of the PAM services
`sudo`, `sudo-i`, `su`, `su-l`, `doas`, `polkit-1`, and every service
named in `/etc/security/console.apps/` (Fedora's `userhelper`), are read
from `/etc/pam.d/`, else `/usr/lib/pam.d/`, else `/usr/share/pam.d/`,
else `other`, with `include`, `substack` and `@include` followed. The
code walks every path through the control values (`required`,
`requisite`, `sufficient`, `optional`, the `[value=action]` form with
its jumps, `bad` and `die`, and a leading `-`, which skips a module
that isn't installed) and counts the stack if some path reaches overall
success without a module that asks for the password or a factor a
program can't supply having succeeded. Modules are in three classes,
and the lists live in the code with a test:
- **always succeeds:** `pam_permit`;
- **always fails for the member:** `pam_deny`, and `pam_rootok` in the
  stacks of `sudo`, `su`, `doas` and the `console.apps` services under
  the setuid `userhelper` (it checks the real uid, which is the
  member's); in `polkit-1` it is counted as always succeeding, since
  polkit's agent helper may run with real uid 0;
- **a caching window:** `pam_timestamp` (vpnc's `config-util` stack on
  Fedora) is walked as failing and reported, like sudo's;
- **the deciders,** which succeed only with the password or a factor:
  `pam_unix`, `pam_sss`, `pam_systemd_home`, `pam_fprintd`, and
  `pam_u2f` without `nouserok` or `userpresence=0`;
- **everything else known,** walked both ways, succeeding and failing,
  since the code can't judge its condition for every caller: `pam_env`,
  `pam_faildelay`, `pam_faillock`, `pam_usertype`, `pam_localuser`,
  `pam_cap`, `pam_gnome_keyring`, `pam_kwallet5`, `pam_ecryptfs`,
  `pam_succeed_if`, `pam_wheel`, `pam_ssh_agent_auth`, and `pam_u2f`
  with `nouserok` or `userpresence=0` (so `auth sufficient
  pam_succeed_if.so user ingroup wheel`, `pam_wheel trust` and
  `pam_ssh_agent_auth` as `sufficient` count).

A module the code doesn't know is "could not check <module>". The stock
stacks of the measured distributions (§13; Ubuntu's trailing `required
pam_permit` after `requisite pam_deny`, Fedora's `pam_usertype` and
`pam_localuser` jumps, Arch's `[default=bad]`) are measured not to
count.

**Reported, not counted.** `status` names each of these, and none
refuses anything:
- `adm` and `systemd-journal` (owner a, GC #16258): they read the logs
  and don't give root. The connector logs no value (§4), runs can't
  dump core (§6, `LimitCORE=1`, apport refused), so what reaches the
  logs is only what a program a run starts writes there itself; the
  README says so;
- `auth_self*` challenges (the member's own password) aren't counted:
  they ask for the password a program can't supply (a grant of an
  `auth_self*` action without a password counts, §11.4);
- `video` (the lead's call, GC #16260): it can read the screen on some
  setups, not the keys; and `tty` (it can write to other terminals);
- another uid-0 account with a password, or locked;
- the caching settings: `timestamp_type=global` or `ppid`,
  `!tty_tickets` (the same as `global`), a `timestamp_timeout` above the
  build's default and up to a day (15 minutes on Debian and Ubuntu, 5
  upstream and on Fedora; read with `sudo -V`), `doas`'s `persist`, a
  polkit action at `auth_admin_keep` or `auth_self_keep`, and a kept
  polkit authorization (§11.4, but for its exception there: a kept one
  that may hide an implied yes on an action that refuses is judged as
  that yes, or is "could not check polkit" where the implying action's
  answer is missing);
- an allowlisted polkit grant (§11.4).

Neither counted nor reported, with the reason: `lpadmin` (CUPS
administration doesn't give root under the stock `cups-files.conf`, its
`SystemGroup` and the filters' user; the lead's call, GC #16260),
`dip` (it starts dial-up connections, a fixed `pppd` configuration),
`wireshark` (it captures network traffic, not the keys), `sambashare`
(it shares the member's own folders).

### 11.2 How the sudo rules are read

Root runs `sudo -V` and `sudo -ll -U <member>`, by the absolute path of
each implementation found (below), with only `LC_ALL=C` and
`PATH=/usr/bin:/bin` in the environment, standard input from
`/dev/null`, at most 4 s each and 1 MiB of output, inside the checks'
overall bound (§11.3; chosen).
- **Which `sudo`.** Every setuid `sudo`, `sudo.ws` and `sudo-rs` in
  `/usr/bin`, `/bin`, `/usr/sbin`, `/sbin`, `/usr/local/bin`,
  `/usr/local/sbin` and `/usr/lib/cargo/bin`, each judged by its
  resolved path (`/usr/bin/sudo` is an alternatives link on Ubuntu
  25.10 and 26.04, where `sudo-rs` is the default and the original is
  `sudo.ws`, measured on 26.04.1: `/usr/bin/sudo` resolves to
  `/usr/lib/cargo/bin/sudo`, and the original is a setuid
  `/usr/bin/sudo.ws`), with §6's folder checks on that path. The code knows the
  format of the original `sudo` (1.9 and later) and of `sudo-rs` once
  measured; parsing `sudo-rs` is a condition for the `install` PR
  (§13). One it doesn't know is "could not check <path>".
- **`sudo -V`**, as root, gives the implementation and the compiled-in
  values (the default `timestamp_timeout` and `timestamp_type`). Whether
  it also prints the `Defaults` as parsed is measured in the `install`
  PR (§13).
- **`sudo -ll -U`** answers from every source sudo is configured with
  (the `sudoers` files and their includes, LDAP and sssd), for this
  host. The code reads each rule's options (`NOPASSWD`, `Options:` and
  LDAP's `sudoOption`), the "Matching Defaults entries" and the "Runas
  and Command-specific defaults" blocks.
- **Rules for any host** come from the `sudoers` files themselves,
  read with `cvtsudoers -f json -e` (aliases expanded; the same 4 s and
  1 MiB bound; on Ubuntu 26.04 it is `cvtsudoers.ws`, beside `sudo.ws`,
  measured), which keeps
  every host's rules and `Defaults`: a rule or a host-scoped `Defaults`
  entry there counts by §11.1 whatever host it names, matched to the
  member by user, group, netgroup (one it can't resolve counts) or
  `ALL`. Rules held in LDAP or sssd are seen for this host only
  (§11.6). Without `cvtsudoers` (a system with `sudo-rs` alone) the
  result is "could not check sudoers for other hosts", and `install`
  names the package that brings it (chosen).
- **`Defaults`, and a rule's `Options`**, are judged against one list of
  entries known not to touch authentication (`env_reset`, `env_keep`,
  `env_delete`, `mail_badpass`, `secure_path`, `use_pty`, `lecture`,
  `insults`, `logfile`, `log_*`, `syslog*`, `!visiblepw`,
  `badpass_message`, `passwd_tries`, `passwd_timeout`, `pwfeedback`,
  `editor`, `requiretty`, `always_set_home`, `set_home`,
  `match_group_by_gid`, `always_query_group_plugin`, `rootpw`,
  `targetpw`, `runaspw` (each still asks for a password),
  `timestamp_timeout` and `timestamp_type` within the bounds above). An
  entry's negation is judged as its own entry: `!lecture` is on the list,
  `!authenticate` counts, `!tty_tickets` is reported. The list holds
  every entry of the stock `sudoers` of the measured distributions,
  checked by a test against each one's `sudo -ll -U` output; it lives in
  the code and grows by a revision of this note. Any other entry is
  "could not check <entry>". `pam_service`, `pam_login_service` and
  `pam_askpass_service` stay off it on purpose: they change which PAM
  stack sudo uses.
- **Failures.** A non-zero exit other than sudo's "not allowed to run
  sudo", any output on standard error, a line the code can't classify,
  or a timeout is "could not check sudo", naming what was printed, so a
  common case (`sudo: unable to resolve host`, a host name missing from
  `/etc/hosts`) can be fixed (chosen: no line is let through).
  (0.1.16) That common case has a code of its own: standard error that
  is exactly one line, `sudo: unable to resolve host <name>: <reason>`
  (a name with no white space or colon, and a reason that is not
  empty), with exit 0, is still "could not check", with the code
  `sudo:own_name`, at `sudo -V` and at `sudo -ll -U` (chosen).
  `cvtsudoers` never prints it: the message is sudo's own (sudo 1.9.17
  on Ubuntu 26.04 printed it at `sudo -V`, while `cvtsudoers` exited 0
  with nothing on standard error), so it is not one of the places. Any
  other output on standard error is as before. It is not let through because, with
  `fqdn` or with rules for a full host name, sudo's answer can depend
  on the name resolving, so a check made without it could miss a rule.
  The member's text, word for word (chosen; for approval): "The
  administrator check can't be done because this computer can't find
  its own name on the network, so this run or proxy is refused. This is
  not your doing. Ask your administrator to add this computer's name to
  /etc/hosts."
- Without any setuid `sudo`, there is no sudo rule.

### 11.3 Where and when it is checked, and where the result lives

A result is one of three (`result` in §7's `admin` message): **admin**
(the member is an administrator, with the reasons), **clear**, or **not
checked** (with what couldn't be checked). It holds its time, the
reasons and the reported settings as fixed codes, never a rule's or a
file's text.
- **`install`** makes every check of §11.1. It **refuses a member whose
  result is admin or not checked**, with the text of AGENT-PLAN §11
  ("Administrator member, install stops, Linux") naming the reason, and
  for the grants the rules file covers (Fedora's packages and firewall,
  Ubuntu's printers, PackageKit's offline updates, systemd 261's update
  cancels) that file, which makes them ask for the password, for the
  member's account only (§11.4, GC #16962).
  AGENT-PLAN §11's install text offers `rules-file --write` only for
  Fedora's packages and firewall and Ubuntu's printers; the text for the
  update actions is owed by an AGENT-PLAN text card. It also refuses a member who isn't a local account
  (§1), and a member who is uid 0 or uid 65534. For polkit's session
  kinds (§11.4) it asks about the member's sessions that exist then; a
  session it couldn't see, or one that appears later, is seen by the
  next run start's own check (§11.4, "Who asks").
- **The run helper, at every run start** (the `admin` message), makes
  the checks of §11.1 before it makes anything for the run. For what
  polkit and logind say it requests a check from the checker oneshot and
  **waits for the result made for that request** (§11.4, "Who asks"; the
  owner's decision, GC #29775: the run waits, then refuses as "not
  checked"; the time is in the checker's design note, §4); it asks them nothing itself, and asks
  only what refuses (the reported settings are read by `install` and
  the elevated `status`). **Admin** ends the run with `member_is_admin`,
  and the connector applies it to every tool, proxies included, until a
  later check is clear (0.1.9, as built: when only the service accounts'
  own are the cause, `service_account_admin`, which blocks runs and
  proxies only; §7). **Not checked** (the wait timing out, polkitd
  restarting) refuses that run only, with the text saying to try again:
  the next run start or proxy opening makes a new request, so a passing
  failure doesn't send the member to the elevated `status` (0.1.9, as
  built: this holds when the reasons are `checker:` codes alone, or
  include a `hidden:` reason and otherwise only `checker:` codes or
  build holds; otherwise, a build hold alone included, the next minute's
  starts and openings are refused without a new request,
  AGENT-LINUX-CHECKER §8). No run is
  refused for being the first after a boot, `install` or sign-in; it
  waits for its check.
- **When a proxy opens**, the connector sends `check` (§7), and the
  helper answers with `admin` as at a run start; a proxy opens only on
  a clear result. So a member who only uses proxies is checked too, in
  its session.
- **The elevated `status`** makes them all again, writes the result to
  `/etc/vettid-agent/<n>/admin.json` (owned by root, group the
  connector's account, 0640, the same folder checks as the
  configuration, §2; the member's `status` gets it through the service,
  since a reason such as an empty password would tell another local user
  what to try), and connects to the service, which reads that file again
  whenever root's `status` connects. **This is how a member clears a
  refusal** after removing its cause: no run starts while tools are
  refused, so the member, or its administrator, runs the elevated
  `status` (AGENT-PLAN §11 says so in the refusal's text). After leaving
  a group, the member signs out and in again first, so its processes
  drop the group.
- **The service**, at each connection, checks the refusing groups
  except `staff`, by gid, from the group database (which every user can
  read) and from the groups the client holds (`SO_PEERGROUPS`, and the
  gid it connected with). A held group the local group database can't
  name refuses the member, since it may be an administrator's group from
  an NSS source the build doesn't read (§1). A member in a refusing
  group gets `member_is_admin` for every tool, as on Windows.
- **Between checks**, the service relies on the newest result, from
  `admin.json` or the helper's last `admin` message, and the member's
  `status` says when it was made.

**The cost.** The checks take the `sudo` calls of §11.2 and one
`CheckAuthorization` per action and subject asked. The `CheckAuthorization`
calls are the checker oneshot's (§11.4, "Who asks"), made for each
request, and the run waits for them; the helper's own part at a run
start is the `sudo` calls and the held-groups scan. Their time at a run
start and at a proxy's opening is measured in the helper PR and bounded
there (10 s in all, each `sudo` call's 4 s inside it; over that, the
result is not checked); the wait for the checker has its own bound
(chosen; its figure is in the checker's design note, §4).
Neither is part of the run's own time limit
(§13).

**The service's own accounts are held to more.** The connector's and the
runners' accounts have no password, so no prompt can be their boundary:
one of them in `sudo`, `wheel` or `admin` (sudo's usual groups), in a
refusing group, or with any sudo rule, `doas` rule or polkit grant (no
session, §11.4), refuses runs and proxies (§4, §6). `install` and the
helper at each start check it. Wherever this note says "an
administrator's group" for those accounts, it means all of these.

**Release gate.** No release of the separate-account mode on Linux ships
before the `install` and helper PRs that build these checks have merged
(chosen); until then only the channel's group check exists. (0.1.15)
**Release line:** before a release, every unit is started on Fedora and
AlmaLinux with SELinux enforcing (GitHub's runners have no SELinux),
since a unit that starts elsewhere can fail there with 226 (§2).

### 11.4 Polkit (owner a, GC #16331)

**The question is put to polkitd itself**, never decided by reading its
rules (they are JavaScript): root calls `CheckAuthorization` on the
system bus, with no user interaction allowed, for each subject and each
action below. A challenge is fine; an error for an action polkit lists,
or no answer, is "could not check polkit". With no polkitd on the
computer (no polkit service unit, no `polkitd` program, and
`org.freedesktop.PolicyKit1` neither on the system bus nor activatable
there) there is no polkit route, and nothing is asked. (0.1.14) A
rules file left in one of polkit's folders still refuses on such a
computer, by the same reach rule as on one with polkitd (below): it is
read when polkit comes back. polkitd's
version is read from the Authority's `BackendVersion` property; polkit
122 is the oldest measured (§13), and an older or unreadable version is
"could not check polkit". (A
computer with only the old `.pkla` authority, polkit 0.105 as on Debian
11, also has a systemd below §1's floor.)

**Who asks** (0.1.6; the lead's call, option c, GC #29458, replacing the
text of 0.1.5 and earlier that had the run helper ask). **The run helper
never uses the system bus.** Its unit hides the D-Bus system socket and
systemd's private socket (§6), so a run, and a flaw in the helper, can't
use them to reach polkitd, logind or systemd; and the helper holds the
member's secret, so it is not given the bus, nor the `CAP_SYS_ADMIN`
that a per-run mount namespace would need to keep the bus for itself
alone. Only the bus queries move (option c); the helper keeps everything
that needs no bus, the held-groups scan of §11.4 included (below).

**Two oneshots, named apart.** In §11.4 and §11.5, **the policy-check
oneshot** is the shared unit of §2 (`vettid-policycheck.service`,
started by its watch units and the request watch, and by its timer, 2 minutes after boot and again after 24 hours of running time): the package
check, the digests and the subgid scan, whose result
goes in `admin.json` as before. (0.1.22) The member's service-manager
subject is not its: it is the checker oneshot's since 0.1.20, and the
checker oneshot's call of the hop is built (vettid/vettid-agent#228). **The checker oneshot** is a new unit of
its own: it asks polkitd and logind the live questions for the subjects
of a session, of no session and (0.1.20, "C7h") of the member's service
manager, and has the bus. "The oneshot" alone, in
older sentences, means the policy-check oneshot.

**What the checker's design must meet** (chosen, except the wait, which is
the owner's decision, GC #29775; stated as rules, and the details are
in the checker's design note):
- **The helper never uses the bus**; polkit and logind answers come from
  the checker oneshot, which is started without `StartUnit` (the lead's
  option c, GC #29458: a timer, or a path unit on a request the
  helper writes; how, and how often requests are served, is owed to the
  design note).
- **The held-groups scan stays in the helper** (option c moved the bus
  queries only; the scan needs no bus): at each run start and proxy
  opening the helper scans `/proc` for the groups the member's processes
  hold and compares them with the group database, exactly as §11.4 says
  below, and a difference is "not checked". The checker oneshot may scan
  too, for its own answers. (0.1.10, as vettid/vettid-agent#159 built it,
  C6b.) The helper scans only after it has accepted a clear result made
  for its request. Its scan is exact for threads in the first namespace
  (the subset rule waits for GC #31191's card #31182, §11.4), and it ties
  the `(sd-pam)` exemption to the user manager the checker named: a clear
  result may carry the manager's pid and start time (`manager_pid`,
  `manager_start`, an optional pair, present only when the checker read
  both; the parser refuses one without the other, and either on any
  result but clear; chosen), and the helper exempts an `(sd-pam)` thread
  only when its parent, read through one descriptor of its `/proc/<pid>`
  folder, is that pid with that start time and every other condition of
  the exemption holds. The checker names the manager whenever it sees its
  `(sd-pam)`, the subset rule included; a clear without the pair is
  valid, and the helper then grants no `(sd-pam)` exemption, so a thread
that needs it is refused (fail closed).
  The helper's own short probe thread (§11.5) is skipped, by the scan
  both the checker and the helper use, only when its real, effective and
  saved uids are all 0 (the member's uid appears only as its file-system
  uid) and its process's cgroup, read through the scan's own descriptor,
  is exactly `/system.slice/vettid-runhelper-<name>.service` (a valid
  pairing name) or that path plus `/supervisor` (where `Delegate=yes` and
  the helper's own cgroup moves put it; chosen). Only root can place a
  thread of that shape there; the skip trusts root. A clean scan that
  finishes after the helper's deadline counts as `checker:budget`, never
  as clear; a late finding keeps its own code (chosen). The scan's wait is
  cooperative: the account lookups take no deadline, a limit the reviewer
  of record graded Low, since the static build reads only local files and
  a stall fails closed.
- **A fresh check per run, and the run waits** (the owner's decision,
  GC #29775: "the run waits a few seconds for the check, then refuses as
  not checked"; the per-run request is chosen). At each run start and
  each proxy opening the helper requests a check and waits for the
  result made for that request, within a bound (chosen; its figure is
  in the checker's design note, §4). On a timeout
  it refuses as "not checked", with the text to try again. No cached
  result is used, so there is no maximum age, no clock to read, and no
  comparison of the member's sessions between runs.
- **The helper uses a result only if it was made for that request**:
  - the request's id (a nonce) is echoed in the result (the mechanism is
    owed), so an old result, or one made for another request, is
    rejected;
  - it is for this pairing's member uid, and from this boot;
  - it was made under the polkit policy polkitd has loaded, shown by a
    real load signal from polkitd (owed: reading the policy files twice
    does not prove polkitd loaded them), so a change to the rules, the
    actions, `polkitd.conf` or the conditions of the allowlist (§11.4)
    is seen by the next run;
  - the member's sessions are asked of logind by the checker itself (it
    has the bus; the call, such as `GetUser` or `ListSessions`, is owed to
    the design note), not read from `/run/systemd/users/<uid>`, which
    logind marks "private data, do not parse" and which a member with no
    session may lack. **If logind answers that the member has none**, the
    checker asks polkit about the no-session subject, and about the
    service-manager subject too while `user@<uid>.service` is active
    ("C7h"), as the merged spec asked the first only, and a clear answer
    from polkit is the asker's clear answer
    (a clear result once the holds below lift; this build holds it).
    logind's answer that the member is
    not logged in (`GetUser`'s `NoSuchUser`, "not logged in or
    lingering", or no session of the uid in `ListSessions`) **is** the
    answer "none". **Only when logind can't answer** (it is down, the
    bus fails, or any other error) is the result "not checked".
  - **A change of the member's sessions during the check** is not
    accepted: the checker reads them from logind before and after
    asking polkit, and if they differ it discards that try and asks
    again (within the run's wait) or returns "not checked" (0.1.24,
    design: a dropped try that found an administrator leaves a later
    clear try not checked, "One polkit question for each kind of
    subject", point 4). There is no comparison between runs.
- **Anything else is "not checked"**: a result that is missing,
  unreadable, not for this request, or whose own content is "not
  checked" (polkitd was down when it ran), and a wait that times out.
- **Said plainly: no run is refused for being the first** after a boot,
  `install` or sign-in; it waits for its check, within the bound above.
  Refused on a timeout is fail-closed, not broken.
- **The result is root-only**, and the helper reads it like its other
  inputs (§11.5): the folder chain up to `/` checked as for `admin.json`
  (§2), opened with `O_NOFOLLOW` and `fstat`ed (a regular file, root's,
  one link).

**Set in the checker's design note.** The checker's files, unit names (which keep §2's
separate prefixes, so no pairing's name can make one), the request
mechanism and its id (for the policy-check oneshot's requests too, and
that no runner can write or pre-create one), the folder it uses and its
creation after a boot, the figure of the wait, polkitd's load signal (or
a fail-closed fallback that does not refuse every run) and the limits
on how often requests are served are specified in **the checker's own design note, reviewed before
its code** (AGENT-PLAN §9 rule 6); this section fixes only the
principles. Where §11.4 and §11.5 once said the helper asks polkitd,
the checker oneshot asks; its no-session subject is forked by it
(§11.5). Since 0.1.7 that note is AGENT-LINUX-CHECKER (0.1.3, a draft). Built: the
pass and its files (C1, vettid/vettid-agent#136) and its questions to
logind and polkitd (C2, #139, merged as 80ff9dd), and the run helper's
hidden-path check (C3, #141, merged as e1041cf; its install half is not built).
(0.1.10) Also built since: the held-groups scan in the checker (C6,
#148 and #156) and in the helper (C6b, #159); the scan of polkit's rules
(C7b, #155 and #157); the scope rule for root-uid threads (#158); and the
subset rule (C7c, #160). Built as installer functions that `install`
does not call yet (Linux `install` is a stub): the checker's units (C4,
#146), the writing of `varlink.json` and the unit's Varlink hidden list
(C5, #151; so today only `/run/dbus` and `/run/systemd/private` are
hidden and no Varlink socket is judged), and the shared policy-check
units with a oneshot that only empties its request folder (C7a, #154).
Built since (0.1.22; vettid/vettid-agent#229 and earlier): the policy-check
oneshot's `admin.json` half, C7d onward: the policy part's D and M, the
boot stamps, the digests and the scan of `/etc/subgid` and
`nsswitch.conf`, the group sources' digest, the package check's two
rounds, the `.policy` files' yes-defaults, each allowed helper's digest
and link steps, the rules verdict bound to D and M, and the rewrite of
the policy part alone under the pairing's lock, with the record of the
pass and the pending markers; and (0.1.23, vettid/vettid-agent#230) a
policy part that can be clear, with each condition tested, and the
agent's own build recorded in it, and rule reach recorded there ("When
the policy part is clear", below), and (0.1.25, vettid/vettid-agent#231)
an allowed helper that is absent recorded as `absent` ("A helper that
isn't there"). (The snapd exception is withdrawn, 0.1.26.) So a production
helper's request meets no checker on an installed machine today.

**This build lets no run start.** The checker's pass turned any clear
into not checked with `checker:groups_unchecked` until the held-groups
scan landed in it (lifted by C6, #148), and the helper still turns a clear into
`external:policycheck` until the list in §11.4 "Before
`external:policycheck` is lifted" is done (AGENT-LINUX-CHECKER §3.2; an
admin answer stays admin). So no production run
on Linux can start for now, and the release gate (§11.3) holds every
release. Lifting the helper's hold is a change that needs its own review. The
texts differ: the connector's "not available in this build" is given
only for a build hold (`checker:groups_unchecked`,
`external:policycheck`, `external:polkit`, `checker:no_bus`); other not-checked codes
(`checker:timeout`, `checker:folders`, `checker:budget`, and so on) get
the connector's other texts (some share its default retry text), and an admin answer is `member_is_admin`. Since
`install` doesn't install the checker's units yet (C4's installer
functions have no caller), a production helper's request meets no
checker today and sees `checker:timeout` (`checker:timeouts` after
three in a row), or `checker:folders` if its folders are missing, before
it can see the hold.

(0.1.14, 0.1.20) **The code for the policy check that isn't built.**
`external:policycheck` is the run helper's own hold: it turns a clear
answer into not checked while the list in "Before
`external:policycheck` is lifted" (below) is not done, and goes when it
is. It is not written in `admin.json`, and it is a build hold, so it
gets the connector's "not available in this build" text. (0.1.23: the
policy part is no longer seeded with it, vettid/vettid-agent#230, so
`admin.json` can be clear; 0.1.22 described the seed as present.)
(0.1.20) `policycheck:manager_unbuilt`, a second code that the
policy-check oneshot was to write until the service-manager subject was
built, is gone: that subject is the checker oneshot's ("C7h", below), so
the policy part has nothing to wait for (0.1.23: the constant is gone
from the code too).

**The subjects** (chosen), so that whichever way the member signs in is
covered. Each is a process (`unix-process`), never a `unix-session`
subject. On polkit 124 and later each is sent as a `pidfd` handle root
opens and passes over the bus: polkitd counts only such a handle as
safe, and only for a safe one gives rules `subject.system_unit` and
`subject.no_new_privileges` (polkit 127's polkitunixprocess.c and its
duktape authority; measured on Fedora 44: with a pid only, a rule sees
no unit; with the handle, `session-5.scope` and `user@1000.service`).
On 122 and 123 it is sent by pid, start time and uid, and §11.6 states
what rules can then decide unseen. On 124 and later the checker has no
fallback (unlike the measurement probe, whose `busctl` falls back on
Ubuntu 24.04): a pidfd that can't be sent is "could not check polkit". The reason for no `unix-session`
subject: polkitd 124 (Ubuntu 24.04) and
127 (Ubuntu 26.04, Fedora 44) abort on one, and a few aborts in a row
reach systemd's start limit and leave polkit failed, which breaks the
desktop's password prompts until `reset-failed` (measured; the lead's
calls, GC #16589 and #16598):
- each of the member's logind sessions, active or not, as logind lists
  them then, asked through one of the member's processes that logind
  places in that session (`sd_pid_get_session`), all four of its uids
  the member's; never the session's leader (a tty session's leader is
  `login`, running as root). A session with no such process is "could
  not check", never a pass. A `manager`-class session (systemd 258 and
  later: the member's `user@.service`; Ubuntu 26.04, Fedora 44 and Arch
  have one, and it was skipped on each) isn't asked as a session: logind places none of its processes in
  it, and polkitd judges them by the member's display session (measured
  on the five desktops of §13 other than Arch);
- while the member's service manager runs, a transient unit of it (the
  checker's waiting program, without `NoNewPrivileges`, as an ordinary
  user service runs): judged by the display session's kind, or with
  `allow_any` when the member is signed in nowhere and the manager
  lingers, but a rule can tell it apart (`subject.system_unit`, and
  `subject.no_new_privileges`, which is the unit's `NoNewPrivileges`
  property, not the process's flag; polkit 124 and later), so it is
  asked too. The caller is the checker oneshot (0.1.20; chosen; not in the spec;
  "C7h"), which asks it as one more subject of its pass, afresh for
  every pass and so for every run's request, and only while
  `user@<uid>.service` is already active (read over the system bus;
  never started for this). `install` leaves this subject to the first
  run: it decides before the pairing's `service.json`, folders and
  units exist, so no request can be put to the checker, and it doesn't
  ask the manager subject (chosen; not in the spec). The elevated
  `status`, which runs after `install`, doesn't start the hop either:
  where it shows the member's answer, it puts a request to the checker
  oneshot, as the run helper does (chosen; not in the spec). The hop runs outside the
  caller's sandbox, and starting it needs the system bus, which the
  checker oneshot reaches as its unit is ("The caller", below).
  The route is a `StartTransientUnit`
  call on the system bus for a system service with `User=<member>` and
  no `PAMName` (so no session is opened and no PAM stack runs), which
  runs the checker in a mode that connects to `/run/user/<uid>/bus` and
  asks the member's manager to start the waiting unit (measured from a
  root shell, `unconfined_t` on Fedora, on Fedora 45, Ubuntu 26.04 and
  Debian 12, signed in and lingering; GC
  #36694). That hop unit gets no `ProtectHome=`, no `tmpfs` over `/run`,
  no `PrivateUsers=` and no address-family restriction without
  `AF_UNIX`, since each would hide or block the member's bus; under
  SELinux it takes the SELinux context of the member's manager: the user
  bus refused a system service's on Fedora 44, though not on Fedora 45,
  with an unconfined or a confined (`user_u`) manager (measured). A
  hop that fails, times out or is blocked is "not checked" with
  `checker:hop_subject`. It reports
  the waiting unit's pid back to the checker, which asks polkitd only
  after confirming that pid itself, held through a pidfd, before
  this subject's first question and after its last, in each round
  ("C7h" below; afterwards, too, that the process still lives,
  by the pidfd, and that the member's display session is the one it was
  before): its cgroup is the waiting unit's own, under
  `user@<uid>.service`, all four of its uids are the member's, and its
  `NoNewPrivs` is 0 (read from its `status`; polkit's
  `subject.no_new_privileges` is the unit's property, not the process's
  flag, so only this check sees the flag). The hop runs as the member,
  who could name another process of its own or shape the unit with a
  drop-in, so the answer stands for the member's processes in that place
  only because nothing else polkitd reads can differ between them: by
  polkit's source (122, 124 and 127) and by runs on Fedora 45, Ubuntu
  26.04 and Debian 12, the subject's user, groups (the database's, for a
  process), session, seat, `local`, `active`, `system_unit` and
  `no_new_privileges` are the same for any process there that passes
  these checks, whatever its program, unit, drop-ins or environment,
  and the answers were the same (GC #36697). Beside a rule that reaches
  the process itself, which "Rules that reach the process" below
  refuses, as far as the fields polkit resolved are stable, only a kept
  authorization differs between them (one the member typed a password for,
  held for that process; below, "A kept authorization"); the readings
  before and after don't certify every moment in between. (0.1.13, the
  lead's call, GC #36695 and #36698) The program's identity and the
  drop-ins are not checked: they would need `CAP_SYS_PTRACE` and
  `CAP_DAC_OVERRIDE` in a root process that talks to a manager the
  member controls (measured: another uid's
  `/proc/<pid>/exe`, and the manager's private socket), more risk than
  they take away.
  **When this subject can't be asked** (0.1.20; chosen; not in the
  spec). It is asked afresh by each pass, so nothing of it is stored,
  and no policy change has an answer of it to clear. What the checker
  answers:
  - `user@<uid>.service` is `inactive` or `failed`, or there is no such
    unit (no manager runs): the subject is not asked, nothing is
    started, and the member is not refused for it. Why that is safe: a
    manager started later is judged by the display session's kind, or
    with `allow_any` when the member is signed in nowhere, and both of
    those subjects are asked in this pass (measured: with the member
    lingering, every action, among them a test action granted to each
    kind alone, gave the manager's process the same answer as the
    session subject with one session, and as the no-session subject
    with none; on Fedora 45, polkit 127 and systemd 262, Ubuntu 26.04,
    polkit 127 and systemd 259, and Debian 12, polkit 122 and systemd
    252, asked by pid there). A rule that tells the manager's unit
    apart, or reads `no_new_privileges`, is refused by the scan
    ("`subject.system_unit` and `subject.no_new_privileges`"). What
    remains is a kept authorization and a later change, as for a later
    sign-in ("Limits of the pass");
  - the unit is in any other state than these and `active` (it is
    `reloading` during a `daemon-reload`, which the member can cause,
    or `activating` or `deactivating`): "not checked" with
    `checker:hop_subject`, and nothing is started;
  - the manager is active but the hop fails, times out, finds no pid or
    more than one in the waiting unit's cgroup, or any confirmation
    before or after the question differs: this subject is "not
    checked" with `checker:hop_subject` (new with C7h: no built code
    has it yet; its name is final when built) and the hop's own code
    where there is one (as built: `checker:hop`, `checker:hop_time`,
    `checker:hop_pid`; the code for no pid or two pids is named when
    built), so the run is refused (fail closed). One attempt per pass;
  - the manager starts, stops or restarts during the pass: the state
    and `MainPID` of `user@<uid>.service` are read at the pass's start
    and after its last question, whether or not this subject was asked,
    and a difference is "not checked" with `checker:hop_subject`, as a
    change of the member's sessions during the pass is
    (`checker:logind_changed`). The pid is read too because a restart
    looks unchanged in the state alone.

  The helper asks polkitd nothing, so at a run start the answer for this
  subject is the checker's, made for that run's request. No schedule of
  requests is needed for it: every run's request asks again. The
  `.pkla` files that the old authority's helpers read are seen the same
  way, at the next request.
  (0.1.19) **The hop as built** (vettid/vettid-agent#226; the bounds,
  the limits and the cgroup place chosen; not in the spec):
  - **"Active":** `user@<uid>.service`'s `ActiveState` is `active`.
    `inactive` or `failed`, or no such unit, means the manager doesn't
    run, so the subject is not asked and nothing is started. Any other
    state (`reloading`, `activating`, `deactivating`, an unknown one, or
    no usable `MainPID`) is "not checked" with `checker:hop_subject`:
    the manager lives, and the member can hold it in such a state.
  - **A queued start:** a unit's `ActiveState`, `SubState` and `Job` are
    read in one call. For the hop unit and the waiting unit, `inactive`
    with a job is a start not yet run and is waited for, within the
    bound; `inactive` without one, or `failed`, has ended. For
    `user@<uid>.service`, `inactive` or `failed` is "not asked" even with
    a job queued, and a state that can't be read is "not checked" with
    `checker:hop_subject`. (A busy manager answered `inactive` right after the
    start, measured on Debian 12.)
  - **Time:** the hop, from its start to the pid, has 10 s, and its
    cleanup up to 5 s more. `TimeoutStartSec` is 10 s on the hop unit
    and 5 s on the waiting unit, `TimeoutStopSec` 3 s on the hop unit,
    and `RuntimeMaxSec=30` on both. The hop unit ends itself; the
    waiting program ends at 25 s on its own, but a member's drop-in can
    swap that program and lift its limits: the member then keeps a
    process of their own, and root holds nothing. A hop that is killed
    leaves its waiting unit for up to 25 s.
  - **The answer:** the hop writes one line, `pid <n>`, on a pipe that
    systemd gives it as standard output: at most 32 bytes, the number
    decimal with no leading zero and from 2 to 2^22, read within the
    bound; anything else is "could not check". Bytes that come with the
    line make it "could not check"; after an accepted line nothing more
    is read. (0.1.20, design) C7h drops the pipe and this line; the
    pid is found as "C7h" below says, and the confirmations that follow
    stay.
    The checker then holds that pid through a pidfd and confirms its
    start time before and after opening it, all four of its uids, that
    its cgroup is exactly
    `user.slice/user-<uid>.slice/user@<uid>.service/app.slice/` and the
    waiting unit's own name, and that it hasn't ended. That says: a
    live process of the member's in the waiting unit's own place at that
    moment (the place measured on Ubuntu 26.04, Fedora 45 and Debian
    12). It says nothing of its `NoNewPrivs`, which the question's own
    confirmations check (above), nor of its program, capabilities, unit
    properties or drop-ins, which nothing checks (0.1.13). Also "could
    not check": a waiting unit outside `app.slice`, a process with no
    `0::` cgroup line, a manager whose SELinux context can't be read,
    and uid 0. The checker's own program path, which the hop unit runs,
    is refused if it ends in " (deleted)".
  - **The hop unit's limits:** `TasksMax=64`, `MemoryMax=256M`, an
    empty `CapabilityBoundingSet`, `NoNewPrivileges=yes` (measured to
    work with `SELinuxContext=` on Fedora 45, enforcing, with an
    unconfined member; not measured with a confined one), and the hop
    makes itself non-dumpable first, and ends if that fails, so the
    member can't attach to it after that (an attachment made before it stays; harmless, since the
    hop isn't trusted).
    The two calls that send a descriptor (the hop's start, with its
    standard output, and polkitd's question, with the subject's pidfd)
    each use a connection of their own that lives for that call; every
    other connection doesn't negotiate descriptor passing, which it
    doesn't need. (0.1.20, design) Once C7h is built, only polkitd's
    question is such a call.
  - **Nothing is killed by the checker:** it stops the hop unit by name
    and waits for it to go, a bounded wait that can end without knowing;
    it signals nothing itself. systemd ends the hop with `SIGTERM`, then
    `SIGKILL` after 3 s. The hop stops its waiting
    unit when the checker goes, on `SIGTERM`, and on any error.
    (0.1.20, design) Once C7h is built, the hop has no pipe to see the
    checker go: it stops its waiting unit on `SIGTERM` (the checker
    stops the hop by name, which sends it) and on any error, and ends
    when its waiting unit has ended, which it looks at once a second. A
    killed checker therefore leaves both units until their own limits
    (point 3 of "C7h"). A unit
    the member keeps alive with a drop-in stays the member's own; no
    root process waits on it.
  - **The caller** (0.1.20; chosen; not in the spec; it was open). The
    caller is the checker oneshot, one for each pairing, which asks this
    subject through the hop as one more subject of its pass ("C7h").
    It reaches the system bus as its unit is (AGENT-LINUX-CHECKER §7:
    no `InaccessiblePaths=` on `/run/dbus`, and `AF_UNIX`), so this
    needs no new program and no change to any unit's hardening for the
    bus. Two other ways were considered and not taken: a separate small
    root oneshot for this question alone, and dropping the hiding of
    `/run/dbus` and allowing `AF_UNIX` in the policy-check oneshot,
    which parses files that a member or a package can shape. What the
    checker's unit needs besides the bus is in "C7h", point 1.
    On Fedora 45, enforcing, the start was refused from a caller in a
    service domain (`unconfined_service_t`): the bus may not write to
    the pipe passed with it (measured). C7h removes that pipe: the
    waiting process is found without a reply from the hop (§11.4
    "C7h", point 1). Until it is built, the subject ends as "could not
    check" on such a system.
- a process of the member's in no session: the checker's own program
  started as the member in a mode that only waits (§11.5). Forked by
  the checker oneshot, a system service, it is in no session, and is checked to be in the
  checker's own cgroup when it is ready and after the questions
  (§11.5), and polkitd judges it with `allow_any`, not by the display session (measured on
  polkit 122, 124, 126, 127 and 128: the six desktops of §13).
  Forked by `install` under `sudo` in a terminal, it sits in that
  terminal's session scope. Its answer is compared as the paragraph on
  comparison says.

**One polkit question for each kind of subject** (0.1.24; built in
vettid/vettid-agent#236, 0.1.26; chosen; not in the spec). Before it,
the checker asked polkitd every action for every subject above, so a
pass grew with the member's sessions. Where no rules file can reach the
process, the answer can't depend on which subject of a kind is asked, so
the checker asks once for each kind and gives every subject of the kind
its representative's answers, with the exceptions of points 5 and 6.
1. **The key is the triple (uid, local, active)**, read directly from
   logind as polkitd reads it (polkit 127's source, confirmed with
   polkitd's debug log on a test build), **never the checker's built
   `Kind`**: that one folds every session without a seat into one kind
   and reads the user's `State` only when there is a seat, so with a
   rule for active subjects and a member signed in over ssh only, the
   no-session subject would answer for the ssh session. So:
   - **uid**: the subject's owner;
   - **local**: the subject's session has a seat (`Session.Seat` isn't
     empty; any seat, so a session on `seat1` joins `seat0`'s kind;
     logind's `Remote` is not it);
   - **active**: the user's logind `State` is `active` (`User.State`),
     read whatever the seats, and not the session's `Active`: a session
     that logind calls inactive, of an active user, is active, and an
     only-inactive user (`State` `online`) gives local true and active
     false;
   - **the session** comes from `/proc/<pid>/cgroup`: a
     `session-N.scope` is that session, `user-<uid>.slice` (the manager
     subject) is the user's `Display` session, and anything else (the
     checker's no-session subject) is none, so local false and active
     false. The session id is compared on the re-read of point 4 but is
     not part of the key.
   **Why the triple is enough:** polkitd's implicit answer depends only
   on (local, active) and the action (local and active gives
   `implicit_active`, local and not active `implicit_inactive`, else
   `implicit_any`); `imply` annotations take the same subject to other
   actions and add no property; the flags are 0 and the details empty.
2. **The representative** of a kind is its first subject in the order the
   checker asks them (chosen). A subject is the lowest eligible live
   process of its session scope that isn't the leader, as the checker
   asks today (measured: for a session with PAM, its `(sd-pam)`
   helper); the manager and no-session subjects are as they are. A kept
   grant shows only on that process (point 5).
3. **The premise: only when no rules file can reach the process**
   ("Rules that reach the process", the same scan), **and every file
   the scan passes is right for it.** A rule's `subject` carries more
   than the triple: `pid`, `seat`, `session`, `system_unit`,
   `no_new_privileges`, and groups (from `getgrouplist` of the user:
   the subject of a process on the wire carries no gids), with
   `isInGroup` and `isInNetGroup`. The scan's grammar reads `subject.user`,
   `local`, `active`, `system_unit` in one form, and the group tests;
   it refuses `pid`, `no_new_privileges`, and a computed or whole use of
   `subject`. `subject.uid`, `seat` and `session` are outside the
   grammar too, and a file that reads them is refused or, if listed,
   was read not to. What the scan lets through, and why by kind is
   still right there:
   - **group tests** (`isInGroup`, `isInNetGroup`) go by the user's
     name, so every subject of one uid agrees;
   - **the grant form of `subject.system_unit`** (an `if` with no
     `else`, comparing with `==` or `===` a string literal that ends in
     `.service` and doesn't begin with `user@`, returning only `YES`),
     and four files of the stock desktops that read `system_unit`: two
     listed, Fedora's
     `org.freedesktop.upower.rules` (`system_unit != "upower.service"`,
     then `YES` for power actions) and GNOME's `20-gdm.rules`
     (`134e91ed`; `YES` only for a unit that matches
     `gnome-headless-session@<user>.service`); and two read by the
     grammar in the grant form, `20-gnome-remote-desktop.rules` (the user
     `gnome-remote-desktop` and the unit `gnome-remote-desktop.service`
     give `YES`) and malcontent's `com.endlessm.ParentalControls.rules`
     (the units `malcontent-timerd.service` and
     `malcontent-webd.service` give `YES`). All four only grant. The
     units of the checker's subjects are `session-N.scope`,
     `user@<uid>.service` and the checker's own service, which equal
     none of those units, so every subject of a kind gets `NOT_HANDLED`
     alike from them.
   The listed files were read again for this purpose. **A file added to
   the list, and a form added to the grammar, must be checked for it
   too**, and so must a new rule that reads another action's answer
   (it must join the guard of point 6); a rules file outside what is read here has every subject
   asked, as before. `subject.session` is point 9's test property.
   The scan is made first, between the two readings of the policy digest
   (chosen; before #236 the code asked first and scanned only a clear answer). So a
   slow scan that uses up the budget now ends `late` where asking first
   could have found an administrator (0.1.26). The
   pass still checks at its end that the member's sessions are the ones
   it began with.
4. **One repeat, shared.** The pass has one already: `sameSessions`
   compares the member's sessions after the questions, asks again up to
   three attempts in all, and then gives `checker:logind_changed`; a
   changed display session and the manager subject's retry count among
   those attempts. By kind adds no loop. The keys of point 1 (and the
   session ids) are read once before the questions, from `ListSessions`
   at the attempt's start, then for each subject `GetUser(owner)` and
   `User.Display` (the manager subject only), `GetSession(id)` and
   `Session.Seat`, and `GetUser(uid)` and `User.State`; and read again
   after the last question. A key or session id that changed is treated
   exactly as `sameSessions` failing: the same count of 3, the same code
   (`checker:logind_changed`), the one deadline. **A key that changes
   and returns between the two readings isn't seen**, as today for the
   sessions. For a changed display session `checker:logind_changed`
   replaces the built `hop_subject`. Two whole tries rarely fit in 20 s
   on Fedora (`checker:budget`).
   **What a dropped try leaves** (the pass generally, not only by kind):
   - **An administrator found in it.** Before a try is dropped (sessions
     changed, a key changed, a process changed, the manager retry) it
     is judged. If it found an administrator, a later try that ends
     clear ends **not checked with `checker:logind_changed`, never
     clear**. The finding can be false: a session inactive at the
     start can be switched to by the member during the try, and
     polkitd's ordinary `yes` for an active session is then judged as
     an inactive session's, which looks like an administrator's. So it
     doesn't make the pass admin, but the later clear try isn't taken
     alone either. A later try that itself finds an administrator is
     admin. Three dropped tries give `checker:logind_changed`, as today.
   - **Its not-checked codes** are discarded with it: the last try's
     count, so a process that exits once does not fail the whole pass.
   - (0.1.26) **The no-session or the manager subject dying during a
     try** has its answers removed before the try is judged, as asking
     every subject does: an administrator seen only through it is then
     forgotten, and by kind a subject others copied from takes their
     answers with it, their own too. That try then has
     `checker:nosession` or `checker:hop_subject`, so it is not clear;
     if the try is repeated for another cause, the next one can be
     clear, and a right that lasts is seen there. **A session's subject
     that dies** is its session changing: the try is dropped and judged
     with its answers, as above.
   - **Policy changed during the pass** is another rule, and stays as
     it is (CHECKER §3.2 step 4): everything read under the old policy
     is discarded, an admin answer too, and the pass goes back to
     step 1, because the new policy is what counts. The two differ:
     a dropped try's administrator was read under the policy that
     still stands, and only the session's state it was judged by may be
     wrong, so it is kept as a doubt; an answer read under the old
     policy may be wrong about anything, so nothing of it is kept.
   **Real passes never saw the repeat taken for a key:** the re-read saw
   no change in any run. Unit tests must cover it (point 10).
5. **A subject whose key is not certain** is asked itself and judged as
   `Either`. It belongs to no kind: it gives and takes no answers, and
   the representative of a kind is its first certain subject. Those
   are a subject whose cgroup can't be read; whose session scope or
   `Display` session isn't among the member's sessions listed at the
   attempt's start; a manager subject whose `Display` is missing; and a
   `user-<uid>.slice` of another uid. Such a subject keeps its session
   id all the same, so a move from one session that isn't listed to
   another is seen at the second reading (0.1.26). **A logind property
   that can't be read at a key reading** (a session's `Seat`, the
   user's `State`, `User.Display`) is not asked around: the pass is
   not checked with `checker:logind`, as before, also at the second
   reading, where an administrator already found then becomes "not
   checked" (0.1.26). (Polkitd then uses its own fallback for
   `active`, which the key can't reproduce.) Only the key readings end
   the pass so (0.1.26): the manager subject's `Display` that can't be
   read at the manager's own two readings loses that subject alone,
   with the pass's code `checker:logind`, and an administrator among
   the other subjects stays one. (0.1.26) **A session or a user that
   is gone** when its `Seat` or the user's `State` is read at a key
   reading, before the questions or after them, is the sessions
   changing: the repeat of point 4, after the questions through the
   dropped try's judgment.
6. **Kept authorizations** ("A kept authorization", below; §11.1
   "Reported, not counted"). From polkit's source, on polkit 127 (with
   Fedora's patches) and 125 (upstream, AlmaLinux 10):
   - **Where it is looked up.** The store is consulted after any
     implicit answer that isn't `yes`, before the handling of retained
     answers, so a kept grant answers `yes` over `auth_admin`,
     `auth_self` or `no`, and before `imply`. It is stored only after a
     retained challenge, and it holds after the policy, the rules or the
     subject's kind change. It is matched for each action, and one
     level of `imply`.
   - **Whose it is.** On 127: the same process, or a sibling with the
     same uid, a live parent above pid 1, the same non-zero cgroup id
     for it and its parent, and the same controlling terminal, whose
     `/dev/pts` is older than both start times; the session id is not
     compared. On 125: the same process only. Of the checker's subjects
     only session subjects can hold one; the no-session and manager
     subjects are new in each pass and have no terminal.
   - **When it changes.** polkitd emits `Changed` when a grant is added,
     expires or is revoked, when its bus name vanishes, and at an
     agent's registration and a reload; on 127 it is not sent when a
     process known by pidfd ends.
   **The guard.** An answer that carries a temporary authorization id is
   not the kind's answer and is not shared: that action is asked of
   every subject of the kind. An action that gates another (the ones the
   `ExecPathIf` helpers check; today `org.gtk.vfs.file-operations`) is
   always asked of every subject. So the representative holds no grant
   that hides a real `yes` (the store is looked up before `imply`: a
   plain `yes` that the others get through `imply` is seen), and a
   grant held by a session of the kind on an action that gates another
   is seen. **The cost that remains:** a kept grant held only by a
   subject that isn't the representative, on an action that gates
   nothing, is not seen. It is a Report under §11.1 either way
   (measured: today's way `auth=true` with the authorization, by kind
   the challenge; the part was clear both ways), with one exception
   (0.1.26): where that kept action's implier is granted only through
   another implication (A implies B, B implies C, A granted, B granted
   only through A, C kept), asking every subject gives an
   administrator (the limit of "A kept authorization" below), and by
   kind, with the representative's answer for C, the part is clear,
   which is polkitd's own answer, since it follows one level of
   `imply`. So the result depends on which subject represents the
   kind. A test pins both results. Tests: (a) a grant on an
   action that gates another, held by a non-representative; (b) the
   representative holds a grant on an action.
   **Measured** on Fedora 44 (polkit 127): a test action with
   `auth_admin_keep` defaults (on the test machine only); the member
   authenticated once through `pkttyagent` run as the member; polkitd
   returned the temporary authorization on the checker's session
   subject of the second session, its lowest-pid process that isn't the
   leader (for that PAM session, `(sd-pam)`; a grant on the leader never
   shows). With the guard, a grant on the representative gave 0
   differences, the action was asked of every subject, and the
   authorization was seen both ways; the part was clear both ways. A
   stand-in for the connector's rules file was needed, else the active
   session was admin through PackageKit's offline-update trigger.
7. **Answers compared,** before (every subject) and after (by kind), with
   0 differences in every case:
   - Fedora 44: 1 session (2 kinds); 3 sessions (active, inactive and an
     ssh session; 3 kinds); 5 sessions (with a `seat1` session and a
     background one; 7 subjects, 3 kinds; 10 passes, a budget of 90 s);
     3 background sessions (2 kinds); 2 sessions of an only-inactive
     user (2 kinds). 131 of the 523 actions answer differently between
     subjects (55 for the only-inactive user);
   - the ssh-only case: a member signed in over ssh only, and a test rule
     that answers `YES` for `subject.active` and `NO` otherwise. The ssh
     session and the manager subject share one key (local false, active
     true); the no-session subject has its own (false, false). Both ways
     agree; the built `Kind` would have joined the no-session subject to
     the ssh session;
   - Ubuntu 26.04: 3 sessions (active, inactive, remote), 3 kinds;
     only-inactive 2 kinds;
   - AlmaLinux 10.3, enforcing: 3 sessions, 3 kinds; 48 of 141 actions
     answer differently between subjects.
8. **Time,** measured with a test build that has points 1, 4, 5 and 6.
   Fedora 44, 10 warm passes on a quiet host, a budget of 90 s so that
   today's 5-session pass completes:

   | Sessions | Today, p50 / worst | By kind, p50 / worst | Questions |
   |---|---|---|---|
   | 1 | 9.87 / 10.77 s | 6.72 / 6.92 s | 1569 to 1047 |
   | 3 | 16.22 / 16.51 s | 9.70 / 10.38 s | 2615 to 1571 |
   | 5 | 21.87 / 22.26 s | 9.47 / 9.77 s | 3661 to 1573 |

   The guard and the extra reads add 1, 2 and 4 questions to the by-kind
   pass for 1, 3 and 5 sessions; no grant was held, so none was asked
   again. The re-read and those questions cost nothing measurable.
   Ubuntu 26.04 with 3 sessions: 2.09 s today, 1.27 s by kind;
   AlmaLinux 10.3: 0.79 s and 0.54 s (p50, the default budget). **These
   two times are from the earlier build**, without the guard and the
   uncertain-key rules; their answer comparisons (point 7) are from the
   later one.
   **Today's limit, plainly:** with the real budget of 20 s and 5
   sessions on Fedora (5 passes), today's pass ends not checked
   (`checker:budget` and `checker:hop_subject`) in all 5, stopping at
   20.06 s; by kind completes in all 5 (p50 9.63 s, worst 9.71 s), with
   no not-checked code. (In those runs the answer was admin through
   PackageKit's trigger, since no connector rules file was installed;
   with the file, a listed member gets a challenge.) The cost of a pass
   by kind follows the kinds present (at most 3 seen), not the sessions.
9. **The cause of Fedora's cost** is
   `/etc/polkit-1/rules.d/49-polkit-pkla-compat.rules` (package
   `polkit-pkla-compat`), which spawns `pkla-check-authorization` for
   each question, about 4.6 ms, while polkitd answers one question at a
   time. (Open; for the owner; not in the spec.) `status` could name
   `polkit-pkla-compat` where no `.pkla` file exists, as a suggestion to
   the member, whose choice it is; it would be a new text.
10. **Tests the code must have:** the repeat (point 4): keys that differ
    once and then agree stay clear, keys that differ three times end
    `checker:logind_changed`; the administrator of a dropped try and the
    not-checked codes of a dropped try, each in its orders (admin then
    clear is not checked with `checker:logind_changed`; not checked
    then clear is clear; clear then admin is admin); a kind whose first
    subject is uncertain (the representative is the first certain one);
    each case of point 5; both ways compared answer by answer on Fedora
    44, Ubuntu 26.04 and AlmaLinux 10, with sessions that differ in
    seat, active and remote; the ssh-only case of point 7; a rules file
    that reads `subject.session` (a per-subject property), for which
    every subject is asked; and both cases of the guard (point 6).

**Rules that reach the process** (0.1.13, the lead's calls, GC #36698
and #36719). Each subject above is one process, asked so that its
answer stands for all of the member's processes of that kind, for the
request's fixed details (§11.6, "What the checks can't see"; for the
no-session subject, not as to `system_unit` and `no_new_privileges`,
§11.6 too) and for the state at the time it was asked. That holds
only while no rule can tell those processes, or two moments, apart.
**The condition is stated as what passes:** every rules file polkitd may
load (the scan's four
folders, below) must be this tool's own rules file exactly, a stock file
listed by its digest **for this property** (below), or a file the scan's
strict grammar parses **to its end** without a failure, and in each
case one whose name doesn't begin with `.` or `#`. Any other file
refuses, whatever the reason: one outside the grammar, and the
file-level reasons too (unreadable, a link where it isn't allowed, too
large, not valid UTF-8, untrusted owner or mode). **Narrower than the
scan's `Undecided`** in one way only: the five
reasons that are about groups alone don't refuse here (`neg_group`,
`nonyes_group`, `admin_group`, `absence_grant`, `early_return`): the
parse goes on past them to the file's end, and only a file so read
passes. For a process subject a group test reads a field that can't
differ between the member's processes. `group_name` refuses: it means
that something other than a string literal stands where the grammar
needs one, in a group test or anywhere else. The grammar reads only
`subject.user`, `system_unit`, `local`, `active`,
`no_new_privileges`, `isInGroup` and `isInNetGroup` (for the reach
question, `system_unit` only in the one form below, and
`no_new_privileges` not at all); `subject.uid`
(polkit 127 and later), `seat` and `session` are fixed fields too, which
it may come to read. Forms that tell two processes apart, and that the
grammar refuses:
`subject.pid`; `polkit.spawn` with anything that differs between the
member's processes; `subject`
passed on whole, printed, looped over, stored or read with a computed
key; `arguments[1]`; a named function given to `addRule` or
`addAdminRule`; `eval` of a built string; a replaced
`polkit._runRules` or `Subject`; a setter or a method on a prototype.
Forms that tell two moments apart: a counter kept between calls, the
clock, chance. (A rule such as `polkit.spawn(["/bin/cat", "/proc/" +
subject.pid + "/comm"])` gave a process of the checker and another of
the member's, in the same place and passing every check above,
different answers on polkit 122 and 127; measured, GC #36697.)

**`subject.system_unit` and `subject.no_new_privileges`** (0.1.14, as
built). polkit leaves both fields out for a caller that passes only a
pid, and when the lookup of the caller's unit fails. A rule that reads
them can then see a field missing for one of the member's processes
and not for another, so a missing field may only take a grant away,
never give one. `subject.system_unit` passes only when all of these
hold:
- it is compared with `==` or `===` to a string literal that ends in
  `.service` and doesn't begin with `user@`, under no `!`;
- the comparison is in the condition of an `if` that has no `else`
  and whose body returns only `polkit.Result.YES`, nested returns
  included.

Any other use of `subject.system_unit` refuses
(`polkitscan:system_unit`), and `subject.no_new_privileges` refuses in
any form (`polkitscan:no_new_privileges`). The group question is
unchanged.

**Its answer** is a result of its own, per file, never one filtered
from the group question's verdict and reason (today a group finding
can stop the parse before a later failure, or hide one: an absence
grant followed by a spawn on `subject.pid` answers `found`). Unless
every file passes, a would-be clear answer for every process subject
becomes not checked, with `checker:rule_reaches_process` from the
checker oneshot and `policycheck:rule_reaches_process` in `admin.json`
(both chosen); **an admin answer stays admin**, since a grant that was
found is a grant. **Who does it:** each asker scans between its two
readings of the policy digest: digest, then the questions and the scan
in either order (the code asks first and scans only a clear answer),
then digest: the checker oneshot for the session, no-session and
service-manager subjects in each pass (CHECKER §3.2). (0.1.23) The
policy-check oneshot records the same scan for the policy part,
bound to D and M: the rules verdict as the scan gives it, and, when a
rules file can reach the process, `policycheck:rule_reaches_process`
with `<path>:<line>` as the `detail` (vettid/vettid-agent#230; "When the
policy part is clear"). A change
between the two readings discards the answers, so a rule
added between the scan and the questions is caught. **The file's name
and line** travel in the result's `detail`, and in the
same field of `admin.json`'s policy part, as `<path>:<line>` for the
first failing file in polkit's order: letters, digits, space and
`._()-:/`, any other byte written `?`, at most 96 bytes with the line,
the path cut from the left first; a file-level reason has no line and
gives `<path>` alone. The text names that file and line, says a
polkit rule there keeps the check from being done and that it isn't
the member's doing, and, for a stock file, that reporting it lets it be
listed.

**Loaded rules against files.** The two digest readings catch a change
during the questions; they don't prove that polkitd runs what was
scanned. A rules file whose name begins with `.` or `#` refuses
(`rule_reaches_process`): polkitd loads it at a start or reload but
doesn't watch it. The rest is a limit (§11.6): a linked rules file's
target edited in place, a `rules.d` folder replaced by another or made
after polkitd's start, a reload slower than CHECKER §5.2's 2 seconds,
and globals that a removed or edited file left in polkitd's engine
aren't seen until polkitd reloads or restarts (the globals: until it
restarts). All need root's own edit. A `touch` and `polkitd.conf` don't
matter here: the rules loaded are then the same as those scanned.

**What a listing vouches for.** Each entry of the stock-file table says
for which property it was read, with its argument: reaching the process
(no form above), or group absence (fewer groups can't gain anything: no
grant on a group's absence, and nothing under a group that could hide a
later grant), or both. An entry read for the first only
doesn't switch off the second: the group scan reads that file as it
would unlisted. The seven texts listed before 0.1.13 are outside the
grammar too and pass only through the table; each was read again for
both properties (the pkla helper is given only the user's name, `local`,
`active` and the action). Measured cost (GC #36699, again with the
strict grammar, GC #36719): of the rules files that six desktops ship
(Ubuntu 24.04 and 26.04, Debian 12 and 13, Fedora 44 and 45) with
libvirt, NetworkManager, flatpak, PackageKit, gnome-control-center,
cockpit, gnome-software, udisks2 and fwupd installed, and of the 19
files in `/usr/share/polkit-1/rules.d` of a Fedora 45 KDE desktop, five
stock texts are outside both the grammar and today's table, and none
reaches the process: GNOME's `20-gdm.rules` (`134e91ed` on Ubuntu 26.04,
Fedora 44 and 45; `4b5c4ab8` on Debian 13) and
`20-gnome-initial-setup.rules` (`23c73650` on Ubuntu 26.04, `6241e147`
on Fedora 44, `97fe618c` on Fedora 45). All five are listed after
reading. `134e91ed` for both properties: it gives nothing without the
`gdm` group, and only YES or nothing under it. `4b5c4ab8` for both: it
has no group test. The three initial-setup texts, which return
`auth_admin` under the group, for the first property only. Without them
the mode stays off on GNOME desktops there. No new grammar. **What a
listing costs:** if an update changes one character of such a file,
those desktops read
"could not check polkit" until a new list ships; the text names the
file and says it isn't the member's doing. A scheduled check of the
listed digests against the distributions' current packages tells in
time (its own card, approved).

**Groups.** A `unix-process` subject's groups come from the group
database (`getgrouplist`); from polkit 124 a caller on the bus is judged
by the groups its process holds. So every thread of the member's (found
in `/proc`, not only the subjects) has its held groups
(`/proc/<pid>/task/<tid>/status`) compared with the database's, as exact sets
(a rule can grant on a group's absence, so fewer counts as well as
more): any difference makes every answer "could not check polkit",
and the text names the process (its pid and program). (0.1.10, as
vettid/vettid-agent#158 built it, owner decision a, GC #31009.) **A
thread is the member's when any of its four uids (real, effective, saved,
file-system) is the member's**, not only when all four are: a
setuid-root program the member starts (`newgrp`, `sg`) runs as root while
still holding the member's groups, and a paused one whose parent has
exited would otherwise be the only holder of a removed group, out of
scope. **A thread with any root uid** among them (the built form, stricter
than the decision's wording, which named root-effective threads) must hold exactly one of
two sets, never a subset, whatever its user namespace and with no
`(sd-pam)` exemption: the member's groups from the database, with each
of its four gids (real, effective, saved, file-system) in the member's
database set; or root's groups from the database, with each of its four
gids in the member's set or root's (the waiting parent of `su` or `sudo`, which
has taken root's groups while keeping the member's real uid; the gid
detail chosen). Anything else is "could not check polkit"
(`checker:groups_differ`; root's set that can't be read is
`checker:groups_db`). So `sudo`, `su -` to root and `pkexec` pass, and a
`newgrp` holding a removed group is refused. Two cases refuse for a
moment and a retry clears them: `pkexec` changes its credentials step by
step after its authorization, and `sudo -u <another account>` passes
through the member's gid with the target's groups. **A known false refusal** (measured, GC #31026): while the
member has `su - <another ordinary account>` open, su's waiting parent
holds the member's uid with that other account's groups, so runs are
refused until that `su` session ends; allowing it would reopen the
`newgrp` gap, so it stays a refusal (the lead's call, reported to the
owner, #31027).
**Group sources** (0.1.14, chosen as to the lists; the text of the
refusal is a proposal; 0.1.15: its own code, `groups_source`). The
static build reads only `/etc/passwd` and
`/etc/group`. polkitd resolves a `unix-process` subject's groups with
glibc's `getgrouplist`, over every NSS source, and `getent` exits 2 for
a source that can't be reached exactly as for "not found". So the
subgid scan and both held-groups scans (the checker's and the run
helper's) first prove that `/etc/group` is the only source of
memberships. One function does it for all three, and for `install` and
the elevated `status`:
- it reads `/etc/nsswitch.conf`'s `passwd:`, `group:` and `initgroups:`
  lines (`initgroups:` is optional; a missing `passwd:` or `group:`
  line refuses), since polkitd takes the member's name and primary group
  from the first source of `passwd:` (measured: `passwd: systemd files`
  with a `*.user` record gives another primary group while
  `group: files` passes). **A closed list of forms** (0.1.15, chosen;
  the owner's rule is to refuse the unusual, not to imitate it) passes, and
  everything else in those three lines refuses with `groups_source`:
  - `passwd:` is `files`, then `systemd` and `sss`, each at most once,
    in any order, with no action;
  - `group:` and `initgroups:` are `files`, then `systemd` and `sss`,
    each at most once, in any order. Each word may be followed by one
    bracket that is exactly `[SUCCESS=merge]`, the status and the action
    matched without regard to case, as glibc does. A merge may stand
    after any word, the last included, since authselect's
    group-merging renders `files [SUCCESS=merge] systemd
    [SUCCESS=merge]`;
  - refused: any other word, status or action, `!`, `continue`,
    `return`, several clauses or blanks in one bracket, a repeated
    word, and `files` not first (without `files` first polkitd may not
    see the member's local groups at all, and an action that goes on
    past a success may end with "not found" for a group that
    `/etc/group` has);
- `systemd` passes only if both hold (the record folders are checked
  whenever any of `passwd:`, `group:` and `initgroups:` names
  `systemd`). None of `/etc/userdb`,
  `/run/userdb`, `/run/host/userdb`,
  `/usr/lib/userdb` and `/usr/local/lib/userdb` holds a `*.group`,
  `*.membership` or `*.user` record (a folder that is absent or empty
  passes). And only systemd's own services listen in
  `/run/systemd/userdb/`: `io.systemd.DynamicUser`,
  `io.systemd.Machine`, `io.systemd.Home`, `io.systemd.Multiplexer`,
  `io.systemd.NamespaceResource` (systemd-nsresourced, 256 and later:
  it serves only the ranges it hands to user namespaces, and its
  `GetMemberships` always answers "no record", in `nsresourcework.c`),
  `org.gnome.DisplayManager` (GDM 49.0 and later: it serves only its
  dynamic greeter users, uids 60578 to 60705; its `GetGroupRecord`
  always answers "no record", and its membership is only in the group
  its greeter user was made for, in `gdm-dynamic-user-store.c`),
  and `io.systemd.DropIn` and `io.systemd.NameServiceSwitch`, which on
  systemd are links to the Multiplexer; any other entry refuses. Why
  the first four and the links can't give the member a group:
  DynamicUser serves only live dynamic uids, Machine only container
  uids and Home only homed users (and `install` refuses a member who
  isn't in `/etc/passwd`), and the Multiplexer and NameServiceSwitch
  bridge back to these and to glibc. (0.1.15, chosen) A homed record,
  any `*.identity` file in `/var/lib/systemd/home/`, refuses too when
  a line names `systemd`, since a homed user's record carries its own
  memberships; the folder joins the digest and the list of watched paths (§2).
  A drop-in `.group` record that names the member was measured to
  appear in `getent group` with `nsswitch.conf` unchanged, which is why
  the folders are checked and any record refuses. With every record
  refused, the forms not tested (`memberOf` on systemd 257 and later, a
  merge with a record) need no separate answer;
- `sss` passes only if all three hold: there is no
  `/etc/sssd/sssd.conf` and `/etc/sssd/conf.d/` is absent or empty;
  `/var/lib/sss/mc/` holds no file; and `/var/lib/sss/pipes/nss` doesn't
  exist. Why: stock Ubuntu desktops have `sss` in `group:` through
  libnss-sss with no domain, and sssd has no default domain and its
  unit doesn't start without one of those configuration paths. But
  `libnss_sss` reads its memory cache in `/var/lib/sss/mc/` before the
  daemon, checking only the file's version and status, so a cache left
  from an earlier domain answers until its records expire. Hence only
  absence passes;
- **nscd:** glibc asks its daemon before any source, so a cached
  membership can answer. A socket at `/run/nscd/socket` or
  `/var/run/nscd/socket` gives `groups_source`, naming it;
- **an error counts as present:** a folder or file that can't be read,
  or an entry that can't be identified, gives `groups_source`. Only
  "doesn't exist" (`ENOENT`) is absence: every other error, `ENOTDIR`
  included, counts as present. "Is empty" passes;
- **how the file is read** (0.1.15; the rules for the whole file). As
  glibc reads it, where that matters: a backslash doesn't join lines;
  `#` begins a comment only at the start of a line, after any blanks, so
  in
  `group: files # ldap` both `#` and `ldap` are words (and refuse); the
  database name ends at `:` or at whitespace, so `group ldap` is a live
  line; names are case-sensitive, so `GROUP:` is ignored, as glibc
  ignores it. Chosen: every bracket must parse on every line; a
  `group:`, `passwd:` or `initgroups:` line given twice refuses; outside
  a comment line (one whose first byte after blanks is `#`), any byte
  other than a
  space, a tab or printable ASCII refuses (glibc takes every `isspace`
  byte as a blank, so a vertical tab or a form feed could hide a live
  line); and a last line that is neither a comment nor blank and has no
  final newline refuses;
- **the userdb folder each caller reads** (0.1.15, chosen): the
  checker and the policy check read the real `/run/systemd/userdb`; the
  run helper reads its view, `/run/vettid-runhelper-<n>-view/userdb`
  (root, 0700, made by the unit, §2, §6), a read-only bind of the real
  folder. The folder is read by names, `lstat` and `readlink` only:
  nothing in it is connected to, and every open is `O_CLOEXEC`. The
  `detail` and the digest keep the real paths, so the three callers'
  digests agree when the folders hold the same entries. **A view that
  is given is judged first**, before anything else, and a bad one
  refuses whatever `nsswitch.conf` names (the same with no `systemd` in
  it as with it): a view that is missing, or has no bind
  (`userdb_view_missing`), a view folder that isn't root's with mode
  0700, or a userdb folder that isn't root's or that others can write
  (`userdb_view_unsafe`), with no fall back to the real folder; its
  `detail` is the first one kept. **It fails closed:** with `systemd`
  named, `io.systemd.DynamicUser` counts only if the `lstat` of it saw a
  socket, and a listing without it refuses (`userdb_no_dynamicuser`),
  since PID 1 always serves it (measured on five systems from about 1.5
  seconds after boot). **The refusal comes before any digest** is
  compared or recorded, at every caller: a refused reading records no
  digest in the policy part and keeps none in the scanner. The digest is
  the same for a healthy machine at all three callers. The helper
  journals, for the administrator, when its view is the reason it
  refused (nothing of the folder's content is logged). The member's
  texts for these two cases, word for word (chosen; for approval). For
  a missing view and a missing `io.systemd.DynamicUser`: "The
  administrator check can't be done because it couldn't be shown that
  this computer takes group memberships only from the local group file,
  so this run or proxy is refused. This is not your doing. Try again in
  a minute. If it stays, tell your administrator." For a view that isn't
  safe: "The administrator check can't be done because a folder it reads
  isn't set up safely on this computer, so this run or proxy is
  refused. This is not your doing. Tell your administrator.";
- **a service in `/run/systemd/userdb/`** (0.1.15, chosen) that is on
  the list must be a socket, except `io.systemd.DropIn` and
  `io.systemd.NameServiceSwitch`, which may be a link to
  `io.systemd.Multiplexer` in the same folder. Anything else there, a
  hidden entry included, refuses;
- **read twice:** all of this is read before the scan and again after
  it, as the rules files are, and a difference is "could not check"; a
  refusal in the second read counts, as well as a changed digest;
- **the digest covers what decides**, not a raw listing, and the helper
  compares it at each run start (not wired yet: that comparison comes
  with C7h), for all three scans: `nsswitch.conf`'s
  content; in `/run/systemd/userdb/`, the sorted names of the entries
  that are not on the passing list, and whether one couldn't be
  identified; in the five record folders, the sorted names of the
  `*.group`, `*.membership` and `*.user` records; and for each of the
  sssd paths and nscd's sockets, whether it is present. A passing
  service that starts or stops then keeps a good clear. The path unit
  watches the folders and paths all the same (§2);
- **the refusal names the source**, and the path if it is a record, a
  configuration or a cache file, in the `detail` (the same alphabet and
  96 bytes as above, but kept from its start and cut at the end, unlike
  a rules path, which is cut on the left), for example
  `sss:/var/lib/sss/mc/group`. (0.1.15) Every refusal above, a change
  between the two reads and an unreadable or unparseable `nsswitch.conf`
  included, has the code `groups_source`; the subgid scan's
  not-checked code for it is `subgid_groups_source`; it is not
  `subgid_changed`, which is the subgid scan's own code for a digest
  that
  changed between its two readings. `groups_db` keeps
  only its old meaning, that the account's or root's groups couldn't be
  read, with its old text and no `detail`. The member's texts for
  `groups_source` (a proposal, for approval). When `detail` names a
  source: "The administrator check can't be done because this computer
  may also take group memberships from "<source>". Only the local group
  file is supported, so this run or proxy is refused. This is not your
  doing. Tell your administrator." When there is none to name (no
  `group:` line, an unreadable file, an unknown action, a change during
  the read): "The administrator check can't be done because it couldn't
  be shown that this computer takes group memberships only from the
  local group file, so this run or proxy is refused. This is not your
  doing. Try again in a minute. If it stays, tell your administrator.".

Measured; none has an `initgroups:` line. **Pass:**
Debian 12 `files`; Debian 13, Ubuntu 24.04 server, AlmaLinux 10 and
Fedora 45 as installed, `files systemd`; the Ubuntu 24.04 and 26.04
desktops, `files systemd sss` with no sssd configuration; Fedora 44 and
authselect `local`, `files [SUCCESS=merge] systemd`; `local` with
group-merging; and `sssd`, plain and with group-merging. **Refuse:**
authselect with-tlog (`sss` before `files`), with-altfiles, nis and
winbind.
In `/run/systemd/userdb/`, with GDM started: Ubuntu 26.04
(systemd 259, GDM 50) and Fedora 44 (systemd 259, GDM 50) add
`org.gnome.DisplayManager` to the stock entries; Ubuntu 24.04 desktop
(GDM 46) adds nothing; Fedora 45 without GDM has only the stock
entries; `io.systemd.NamespaceResource` appears only when
`systemd-nsresourced.socket` is enabled, which it was on none. Arch
isn't measured.

**(0.1.10) Fewer groups when no rule grants on an absence** (C7c, as
vettid/vettid-agent#160 built it; the owner's decision, GC #30863). A
stock desktop can leave a member's process holding fewer groups than the
database lists (a group added since sign-in; a desktop service that
starts with no supplementary groups, such as KDE's `ksecretd`, started by
its PAM module at sign-in; GC #30861). The checker oneshot accepts such a
thread in the first user namespace (a map that can't be read counts as
the first, as below) holding a strict subset of the database's set,
only when no uid of the thread is root and the scan of polkit's rules
finds no rule that grants on a group's absence. Extra groups, and gids
outside the member's, still differ. **The scan of polkit's rules**
(vettid/vettid-agent#155 and #157; defined so far by that code, its
erratum in AGENT-LINUX-CHECKER owed) reads polkit's JavaScript rules
against a closed whitelist grammar and answers one of three: `None` (no
rule grants on a group's absence, proved: every rule is inside the
grammar, or is one of a short table of stock files accepted by the
SHA-256 of their whole content and listed for group absence (0.1.13),
or is this tool's own rules file exactly;
a name not ending in `.rules`, which polkit doesn't load, is passed
over), `Found` (a rule clearly does: an allow
under a negated group test, or a non-allow return under a group test
followed by an allow), or `Undecided` (anything it does not fully
understand, a rules file or a link's target not owned by root or
writable by group or other, a file gone before it was read). It never
answers `None` for what it doesn't understand. It reads the four folders
`/etc/polkit-1/rules.d`, `/run/polkit-1/rules.d`,
`/usr/local/share/polkit-1/rules.d` and `/usr/share/polkit-1/rules.d`,
in that order under one root (the two polkit's source reads and the two
more §2 watches, a superset, so sound; any other list is `Undecided`,
chosen). It runs after the checker's first reading of the policy digest
and before its second: a change between the readings discards the answer
and the pass asks again, rules scan included, within its budget, and
answers `checker:changed` only when the budget ends. `Found` or
`Undecided` gives the exact rule; no time left for the scan gives
`checker:late`. **Its limit:** the `None` proof covers polkit's rules
only; a D-Bus policy's group deny or a file's group mode that a missing
group would open is not covered (none was found on one Fedora machine,
not a survey; the reviewer of record's note on #160). The run helper's
own scan (§11.3 and "What the checker's design must meet", above) stays
exact in the first namespace until it can read the same verdict: under
the owner's approval (GC #31191) of card #31182, option (1) (design, not
built), the policy-check oneshot records the rules scan's verdict in
`admin.json` with the digests it was read under, and the helper applies
the subset rule only when that verdict is `None` and the digests still
match, else exact. Outside the first
user namespace (a rootless container's process) fewer groups are
accepted, and so (0.1.22: the overlap check is built, in the scan's
`subgidFewer` and in `DecideSubgid`, but nothing reads `admin.json` in
a production run yet, so as the build stands any group beyond the
database's is `checker:groups_differ`, subgids included, until item 7
of "Before `external:policycheck` is lifted" is built) are gids inside
the member's own `/etc/subgid` ranges
(a rootless container whose image gives its root supplementary groups,
which map to the member's subgids; the owner's a, GC #16829), while any
other group beyond the database's is still "could not check polkit"
(the lead's call, GC #16712): such a caller is judged by fewer real groups, which matters
only for the limit of §11.6. This rests on the overlap check below: a
subgid is accepted only because no range of the member's holds a gid the
group database resolves (until the next scan, a group added inside a
range in a source other than `/etc/group` is accepted as a subgid,
§11.6), and a range that does is "could not check
polkit" whatever the processes hold. `/etc/subgid` is read once per
check, and the same ranges are accepted and scanned. A line counts as
the member's as `newgidmap` counts it: by name, by uid, or by another
account name with the member's uid (shadow's `is_same_user` in
`lib/subordinateio.c`), that name looked up in `/etc/passwd` only, since
the builds are static and read no NSS source (§1). A line of the member's that isn't exactly
`name:start:count` with plain decimal numbers (no sign, no leading
zero) is "could not check polkit". Container root can hold any gid in the
member's `/etc/subgid` ranges, so where such a range contains a gid the
group database resolves to a group, the member could hold that
group at will: that is "could not check polkit", naming the range and
the group (chosen). Each gid of the range is looked up by key: the
static build runs `getent group` with the gids as keys, in batches of
4,096, with a time limit of two minutes for the whole scan (chosen); an
exit other than 0 (all found) or 2 (some not found), no `getent`, the
time limit passed, or an `/etc/subgid` that exists but can't be read is
"could not check polkit". (`getent` exits 2 for a source that can't be
answered as for "not found", which is why §11.4's "Group sources"
first proves that `/etc/group` is the only source.) A default range of
65,536 gids takes longer than a run start's bound
(§11.3), so only `install`, the elevated `status` and the oneshot make
this scan (chosen), once per check (the oneshot's two agreeing checks
compare the rest; the scan isn't repeated); its result goes in
`admin.json` with the digests of `/etc/subgid` and `nsswitch.conf`,
which the watch units watch (§2). The helper at a run start compares
those digests (a change: "not checked" until the oneshot has scanned
again) and checks the local `/etc/group`, which it reads anyway, for a
gid inside the member's ranges itself. Ranges from an nsswitch `subid:` source
(sss, FreeIPA) aren't read, a limit of §11.6. Whether a process is in
the first user namespace is read from its `uid_map` and `gid_map`: the
identity over every id, which only the first namespace has unless a
privileged process made one so (writing a map needs `CAP_SETUID` or
`CAP_SETGID` over those ids in the parent namespace, which the member
lacks, and `newuidmap` and `newgidmap` let it map only its own id and
its subordinate ranges). Both are readable without `ptrace`
access, unlike another uid's `ns/user` link, which would need
`CAP_SYS_PTRACE` (not in the helper's set, §6); a map that can't be read
is taken as the first namespace, so the process is compared exactly.
Only a process that is gone (`ENOENT` or `ESRCH`) is skipped: any other
error reading a process's `status`, a `/proc` that can't be listed, or
`/proc` mounted with `hidepid` in a mode that hides processes from the
helper is "could not check polkit", since the scan would otherwise pass
having seen nothing. The scan runs with the checker's own file-system
ids (fsuid and fsgid 0), never on the helper's probe thread, which
switches them to the member's (§11.5). The helper, the policy-check
oneshot and the checker oneshot run as
root without `CAP_SYS_PTRACE`, so they are judged as the kernel judges them:
`hidepid=1` or `2` (`noaccess`, `invisible`) hides nothing from a
member of the mount's `gid=` group, which is gid 0 when no `gid=` is
given (as the helper's gid is); `hidepid=4` (`ptraceable`) hides the
member's processes from the helper whatever its group; an unknown mode
counts as hiding (chosen). `install` and the elevated `status` judge the
mount the same way, as if their gid were 0 and they held no other
group or `CAP_SYS_PTRACE`, so that all checks agree. The
checker confirms first that its own maps are the identity
(otherwise unmapped gids read as 65534). Besides the subset rule above
and the helper's probe thread (§11.4 "What the checker's design must
meet"), the one
exemption is the user manager's `(sd-pam)` child (its parent the
`MainPID` of `user@<uid>.service`, the manager's oldest child (as built,
chosen: the manager forks it before any unit), in the first user
namespace, holding no groups at all), which holds none (measured on Fedora 44); a name and
a parent can be had by any unit's process, and dropping groups needs a
user namespace of one's own. `(sd-pam)` is dumpable, its `/proc` entry
the member's (measured on Fedora 44), so where `ptrace` is allowed
(`ptrace_scope` 0, as Fedora sets it through
`elfutils-default-yama-scope`; Yama's own default is 1) the member could make it call the bus with
no groups: that again reaches only the limit of §11.6. For a group the database no longer gives (a member taken
out of `wheel` while signed in, whose session still holds it) the text
says to sign out and in again; for one added at sign-in that the
database never lists (`pam_group`) it names the group and its source
(chosen; to measure, §13).

With the member signed in nowhere (an `install` over SSH as another
user, say), only the no-session subject is asked (and the manager's
unit, if the manager lingers). When the member then signs in, the
next run start's own check (§11.4, "Who asks") asks about the sessions
then, and the case waits for that run, whose stub runs in the member's
session.

**Which actions refuse: every action meant for an administrator**
(owner a, GC #16331, the inverted rule). The checker enumerates the
actions polkit lists (`EnumerateActions`), and asks only those; an
action the list doesn't hold isn't asked. Each answer is compared with
the default **for the kind of subject polkit judged**, worked out as
polkitd's logind backend does (polkitbackendsessionmonitor-systemd.c and
polkitbackendinteractiveauthority.c; measured, GC #16634): the
process's own logind session, else, for a process of the member's
service manager, the member's display session, else none. A session is
local when it has a seat (`sd_session_get_seat`) and active when the
session's own user (`sd_session_get_uid`) is (`sd_uid_get_state`: any
of that user's sessions is active);
`Remote` isn't consulted. A local active session is compared with
`allow_active`, a local inactive one with `allow_inactive`, and a
session that isn't local (an SSH session), or none, with `allow_any`.
So the no-session subject is compared with `allow_any` under the
checker oneshot, and with the `sudo` terminal's session's default under
`install`; where it lands in a session already asked as a session
subject, its answer adds nothing and is dropped. The checker works the
kind out from logind only and never reads it back from the answers, so
an administrator's own rule that refuses or asks where the defaults
grant can't leave a subject on "could not check". Where §13's
measurement reads the kind back from polkitd's own refusals (to show
that logind's kind is the one polkitd used), only the actions outside
the rules file count: with the file in place their answers follow the file, not
the stock defaults, so a stock `yes` that now asks would count against
the active kind (measured on Arch with the update cancels in the file,
GC #16934).

**Which folders.** polkitd reads actions, rules and `polkitd.conf`
from `/etc/polkit-1`, `/run/polkit-1`, `/usr/local/share/polkit-1` and `/usr/share/polkit-1` (polkit 127 on Fedora 44 and Ubuntu 26.04, measured;
Ubuntu 24.04's polkit 124 reads actions from all four and rules from
`/etc` and `/usr/share`). Every check of this section, the watch units,
the package check and the inputs of §11.1 cover every folder polkitd
reads on that computer; a `.policy` file under `/usr/local/share`,
which no package owns, counts as the package check says.

**Which default.** For the actions that refuse whatever their defaults
(below), the default compared with is the one **recorded in the
code** (upstream's, measured), never the
one on disk: a `.policy` file on the computer that makes one of them
weaker (`yes` where the recorded default asks for a password) counts as
a grant to every account, so the member is an administrator. For every
other action, a `.policy` file whose defaults include `yes` for any
kind of subject is checked against the package database (the package
manager's own records, read as root and compared by the check itself,
never the package manager's verdict, as the paragraph on records says):
one no
package owns, or one whose content the
package manager reports as changed (its digest or size; a changed time
stamp or mode alone doesn't count), counts likewise, a file snapd wrote
for a snap included (0.1.26: no exception for it, the owner's choice,
GC #39516; measured in §13), and the install text names it (the README
says software installed outside the package manager can ship such a
file). `install` and the elevated `status` make this check, and so does
a root path unit for each watched path (`vettid-policycheck-watch@.path`,
§2, watching every folder polkitd reads) that starts a oneshot whenever they change, and
at boot, with no password: so a system update is checked as it happens, and
only a real new grant refuses (the lead's call, GC #16374). The oneshot
waits until the package manager's lock (`dpkg`'s two locks, rpm's
transaction lock, pacman's lock file `db.lck`, whose presence is the
lock; one that stays for minutes, as a crashed pacman leaves it, keeps
the result "not checked", and its text names the file) is free and the database is quiet, then checks, and
records a result only when two checks a few seconds apart agree; until
then it records "not checked". Each answer holds for the package records
as they were when they were read: an update that finishes while the
files are being hashed can leave it based on the earlier records, as
"changed" or as "unchanged", and the next check corrects it. (0.1.14)
The pass lists the pairings, each folder under `/etc/vettid-agent` with
a valid name. The package check is made once for all of them, with one
wait for the package manager's lock, and each pairing's own parts (its
member's subgid scan) beside it. A pairing whose `service.json` can't
be read gets a policy part "not checked" (`policycheck:config`,
chosen); one whose group can't be resolved is skipped and logged, with
no guessed group; and one bad pairing never stops the others. **A
pairing being uninstalled or replaced.** Uninstall, under the pairing's
lock, after a good wipe and seal (§13), begins removing the folder by
renaming it to a name that isn't a valid pairing name
(`/etc/vettid-agent/.removed-<n>-<random>`, chosen; a valid name
begins with a letter or digit), and removes it after; a rerun finishes
any `.removed-<n>-*` it finds. The pass never
creates `lock`: it opens the one that is there, and a folder that has
gone gives no new one. A live pairing with no `lock` stays "not
checked", so `install` must make it (0.1.16). The pass keeps each
pairing's folder open from
the listing
to the write, since a file system can reuse an inode. After taking the
lock it checks that the
pairing's folder still has the device and inode it listed, and that the
path of `lock` still names the file it locked, and under the lock it
reads `service.json` again and writes only for the same pairing and
member uid that it checked. So it writes no `admin.json` into a pairing
that was removed, or removed and installed again (also for the same
member), after the pass listed it. A pass removes the pending markers
of pairings that are gone, and its own when it finds the pairing gone
after taking the lock. It rewrites only the policy part of each
`admin.json`,
carrying every other finding forward (the snapd and Kubernetes items,
the sudo, PAM and group findings): it never writes
"clear" for what it didn't check. It and the elevated `status` take the
pairing's lock (§2) before writing `admin.json`, so neither overwrites
the other. (0.1.14) A good write of the policy part by `install` or by
the elevated `status`, under the lock, removes `pending-<n>` as the
pass does, and lifts an unfinished record of the pass for that pairing
only (chosen): a policy part lifts a record with no end when it was
written in the current boot and the record is from another boot, or
both are from the current boot and the part was written after the
record's start. A pass that is still running sets its own marker again
when it has a result, so a finding isn't lifted by it. For this the
policy part gains three fields (0.1.14, chosen): `boot_id`;
`written_boottime`, the time of its writing in `CLOCK_BOOTTIME`; and
`order_boottime`, the time of the last part that wasn't
`policycheck:deadline` or (0.1.21) `policycheck:read_changed`, which a part with either carries
forward from the old value only when that value is from the current
boot, and otherwise writes as 0. A part from another boot counts as the
oldest in the order below. A digest mismatch the helper sees that
persists asks for it again (by a request, not `StartUnit`, §11.4 "Who asks"; on the schedule
of "Who tries again" below); if it still hasn't settled after a few
minutes, the result's text says to run the elevated `status`. Each check
records the files' digests in `admin.json`; at a run start or a proxy's
opening the helper only compares digests and runs no package manager,
and while the oneshot hasn't caught up with a change the result is "not
checked" ("try again in a minute"). **Every allowed helper program**
(each program on the `exec.path` allowlist, and each allowed with an
action's id, below) is held to the same check, whatever its defaults:
owned by a package and unchanged, watched by a watch unit, its digest
recorded; one no package owns or whose content changed makes that
action, when polkit grants it to the member without a password, "could
not check", so it isn't allowed (the lead's condition, GC
#16589).

(0.1.22; chosen; not in the spec; the record built in
vettid/vettid-agent#231, 0.1.25; the run start's comparison is item 7 of
"Before `external:policycheck` is lifted", not built) **A helper that
isn't there.** An allowed helper that is absent has the status `absent`
in the package check and gets a record in the policy part, so that
"never recorded" is never taken for "absent". The record stands under
the first component of the path that is not there (the helper's own
path when only its last component is missing; otherwise a folder on the
way, or the first missing component of a link's target), with the word
`absent` in the digest's place and no link; the links met on the way
are recorded as they are. The record is written only when each of those
links passes the package check and the component's path can be held in
`admin.json`; otherwise the helper gets no record and is reported
(`pkg_helper:<name>`). Several helpers that stop at the same component
share the one record. Since the record is not always under the helper's
path, a lookup by that path alone isn't enough: the run start walks
each helper's path again and compares each link and the component it
stops at. At a run's start: recorded absent and still absent is
unchanged; recorded absent and now there is a change, so "not checked"
until a new pass; no record at all for the helper is "not checked". A
helper absent in one of the two package rounds and there in the other
is a change between them (`external:policy_changed`), never a clear.

**Linked action files** (0.1.17; chosen; not in the spec). A linked
`.policy` file counts only if every step on the way to the final file
lies directly in a folder a watch unit watches: a polkit `actions`
folder, or `/etc/alternatives` under these conditions.
- The alternatives step is a direct entry of that folder, a link owned
  by root, in a folder only root can write (`/etc/alternatives` and
  `/etc`).
- Its next step is again in a watched polkit folder.
- There are never two steps there, and never the final file.
- Otherwise the action is "could not check", with the code
  `pkg_link_outside` and, in `detail`, the first place on the chain
  that is outside (only the first; for a target refused for its `..`,
  the link that holds that target). No `detail` is written beside the
  rule-reach code (`policycheck:rule_reaches_process`), whose own detail it
  is.

A `rules.d` folder is not such a folder: polkit reads no action file
there. A link met on a folder of the path, rather than on the file
itself, is outside, so the chain is always one line of links. A link
target in which `..` follows a name is outside, whatever it leads to:
its place depends on folders that nothing watches, and one that is
missing now can be made later. Where the walk stops at a missing
place, that place must be the one the targets name; otherwise the
chain is outside. (0.1.21) The `/etc/alternatives` link counts as
watched only if the etc-alternatives instance is enabled (the link
`paths.target.wants/vettid-policycheck-watch@etc-alternatives.path`,
root's) and the template's file holds the line `PathChanged=%f` (a
regular file of root's, not writable by group or others): the service,
in its sandbox, can't ask systemd what the units watch, so it reads
them, and the elevated `status` reports a watch unit that isn't active
(§2; the files say what is meant to be watched, `status` that it is). A link that is swapped
between the look and the read is caught: the alternatives link is read
again, on descriptors, and must say the same; elsewhere the pass's
second whole look must agree with the first.

A `.policy` file that is outside but holds no "yes" is skipped, as any
such file is, when its content was read; one whose content can't be
read stays "could not check". The skip depends on the digest D: it
follows each link to the file, wherever it is, so a "yes" written into
it later changes D, and the helper's comparison of D at each run's
start (C7h) sees it. No watch does.

**Package owners.** Where an alternatives step counts, a missing
package owner is not held against either alternatives link: dpkg lists
neither (measured with FirewallD on Debian and Ubuntu), so no package
vouches for the `/etc/alternatives` step. That is enough: the link and
its folder are root's and only root can write them, and the final file
is judged in full (owner, digest, package) as before. A package that
does list one of the two links is held to it as for any link (its
state, and "changed" for another target). Any other unlisted link still
needs its owner. **Why:** FirewallD's action file on Debian
and Ubuntu is such a chain; on Fedora, AlmaLinux and Arch its link
stays in the same folder (measured).

No member reads `pkg_link_outside` yet; its text comes with the change
that shows it.

**What the watches don't see** (0.1.17). Some changes start no pass:
- a watched folder's parent replaced, or a mount over a watched folder
  made later;
- a helper reached through a link that is retargeted: the helpers have
  no link rule, because the comparison at each run's start (C7h)
  judges them again by their digests; that comparison also covers a
  replaced parent folder, once C7h is built;
- an outside `.policy` file with no "yes" that later gains one (above):
  only the comparison of D at a run's start (C7h) sees it.

**What the split fixed** (0.1.21; measured on Ubuntu 26.04, systemd 259,
AlmaLinux 10.3, systemd 257, and Fedora 45, systemd 262). In the one
path unit of 0.1.20 and before, a `PathChanged=` on a path that doesn't
exist stopped changes to existing watched files from being seen, when
the missing path's nearest existing folder was their folder or one above
it. With `/etc/userdb` absent, the one unit missed a rename over
`/etc/subgid` (Ubuntu and AlmaLinux), an in-place write to it (Ubuntu
and AlmaLinux) and `sed -i` on `/etc/nsswitch.conf` (all three); with
helpers absent from `/usr/libexec`, it missed a rename over one that is
there, as rpm replaces a file (AlmaLinux). One instance of
`vettid-policycheck-watch@.path` for each path (§2) saw every one of
these on all three systems, and every path whose escaped name differs
from the plain one. So no change of a watched path itself is on this
list for that reason any more.

**A burst doesn't stop the units** (measured on Ubuntu 26.04 and
AlmaLinux 10.3, and again with the instances): 300 `update-alternatives
--set` in 0.1 to 0.25 s and then 1000 `ln -sfn` in `/etc/alternatives`
in 0.25 to 0.8 s left every watch unit active (0 of 44 inactive), each
below its trigger limit of 200 in 2 s; with the service's
`StartLimitIntervalSec=0` it is never refused a start. A change made
while a pass runs starts no pass after it (measured: one start for the
whole burst during a 5-second run); "Limits of the pass" below says
what catches it.

**Before `external:policycheck` is lifted** (0.1.17; the order and the
name C7g2b1 are 0.1.20, chosen; not in the spec). The hold goes when
every item is done, not when the `admin.json` half alone lands. In this
order:
1. **done (0.1.20's C7g2b1; vettid/vettid-agent#228):** the checker oneshot asks the member's service-manager
   subject through the hop (C7g2a) as one more subject of its pass,
   together with points 1, 3 and 4 of "C7h" below: the waiting process
   found without a reply from the hop, a checker that ends from
   outside, and the pidfd checks rerun from the checker's real unit on
   Fedora 45, AlmaLinux 10 and Ubuntu 26.04. It can't work on Fedora,
   enforcing, without them (point 1). The checker oneshot already
   reaches the bus, so no way to the bus is decided first ("The
   caller");
2. **done (0.1.21; vettid/vettid-agent#229):** the watch split into one
   path unit per path (§2), with a change made during a pass caught (a
   rerun, "Limits of the pass"), a pass 24 hours of running time after the last, and an automated root
   test on Ubuntu, in CI, that shows a replaced helper, a renamed or
   rewritten watched file and a retargeted alternatives link each
   start the service;
3. **done (0.1.28):** the time of the helper's own reading of polkit's folders at a run's
   start, measured on the six desktops of §13 (Arch is not measured; CHECKER §4) against the bound of a
   run's start ("C7h", point 2), and the time of the pass with the
   manager subject on the slowest supported desktop, against the 20 s
   of its budget ("C7h"): at most 8.6 ms for the reading; for the pass,
   p99 at most 12.2 s (Fedora 44, five sessions), and 10.6 s with two
   sessions, within the guide of 17 s that "C7h" set;
4. **built in part (0.1.22; vettid/vettid-agent#229 and earlier; 0.1.23: #230):**
   the policy-check oneshot's `admin.json` half (its checks and its
   writer, C7d onward), which builds the stored policy part that the
   run start compares in item 7. What is built is in the status line
   (the seed is gone and the agent's build is recorded, #230; an absent
   helper is recorded, #231; rule reach is built, #230). Nothing of it
   remains: the snapd exception is withdrawn (0.1.26, GC #39516);
5. **the rules scan over §13's six desktops** (0.1.23; open). With a
   real pass (vettid/vettid-agent#230), on Ubuntu 26.04 and Fedora 44
   the scan of the stock rules completes with `undecided`
   (`polkitscan:parse`; both ship `20-gnome-initial-setup.rules`),
   which a clear part records as it is, and the part is clear; on
   Fedora 45, AlmaLinux 10, Debian 13 and Ubuntu 24.04 the verdict is
   `none` and the part is clear. What is left: a test that every stock
   rules file of the six desktops gives a completed verdict, and that
   one changed token still doesn't decide clear wrongly;
6. **a pairing's lock made by `install`** (0.1.25): `install` on Linux
   makes each pairing's `lock` file, also in a pairing folder that is
   already there, and its test shows it, since a folder without it
   keeps every pass unended ("If that write fails too");
7. points 2 and 5 of **C7h**, last (**built in part**, 0.1.29,
   vettid/vettid-agent#239: all but D and M and the helpers' files; "C7h",
   point 2, "How the run start reads the part"; the connector's
   "not available in this build" text for every `external:part_*`
   code matches them by their prefix and is not tied to the hold, so
   whoever lifts the hold also removes that match, with a test that ties
   the two; otherwise a real difference would read "not available in
   this build"): its comparison at each run's start
   (of D and M, the subgid scan, `nsswitch.conf`, the group sources,
   the allowed helper programs' files, each recorded present or
   `absent` (a helper with no record is "not checked", never taken as
   absent; "Every allowed helper program"), and the agent's own
   build), as
   "Limits of the pass" below already requires, and the helper's act on
   "not checked".

**C7h** (0.1.20; the checker oneshot's call of the hop, with points 1,
3 and 4 below, is built in vettid/vettid-agent#228 (0.1.22); the run
start's comparison and the helper's act on "not checked" (points 2 and
5) are design, not built; chosen; not in the spec unless said). The step in which the checker oneshot asks the member's
service-manager subject through the hop, as one more subject of each
pass (C7g2b1), the run helper compares at each run's start what the
stored policy part was judged on, and the helper acts on "not checked".
The only caller of the hop is the checker oneshot ("The caller");
`install` leaves this subject to the first run (it decides before the
pairing's files and units exist, so it can put no request to the
checker), and the elevated `status` starts no hop.

**Why the checker oneshot asks it** (measured; the rule is chosen; not
in the spec). The checker oneshot already has the system bus,
`AF_UNIX`, the host's `/proc`, the load check, and D and M, and it
answers afresh for every run's request. Asking this subject there
needs no new root program and stores nothing for this subject, so
no run is refused for a sign-in since the last pass. Its price is
time. **Measured** with the real checker as root, the member in N sessions, 50 passes with and 50
without the subject and its hop, alternating, the budget of 20 seconds
never reached and every pass clear (the table is AGENT-LINUX-CHECKER
§4): Fedora 45 with two sessions, p50 / p99 1.30 / 1.33 s without and
1.89 / 1.90 s with; Ubuntu 26.04 with two, 1.29 / 1.39 s and
1.88 / 1.98 s; Fedora 45 with three, 1.70 / 1.73 s and 2.29 / 2.32 s.
One more subject is about 490 questions to polkitd and about 0.6 s on
these VMs. The test's unit ran as `unconfined_t` on Fedora; the real
unit is not measured (point 1 says why it needs no passed pipe; point 4
reruns the checks from it). On a machine like the Fedora 44 desktop of
CHECKER §4 (5.9 ms a question on average; p99 13.9 s with two sessions,
which is 1557 questions, so about 8.9 ms each at that p99), the same
490 questions come to about 2.9 s more at the mean and about 4.4 s more
at that p99's own rate. So p99 is about 16.8 to 18.3 s with two
sessions; with three sessions (p99 13.5 s for 2076 questions there)
about 16.4 to 16.7 s. **These figures are calculated, not measured.**
The rule set was p99 at most 17 s with two sessions, so a Fedora 44
desktop with two sessions may be over it; it is within the 20 s of the
pass's budget, and a pass that is too slow is refused (not checked),
never clear. The rule was a guide (chosen); (c) stands, since both
supported hosts measured add 0.6 s. **Measured since (0.1.28), asking
by kind** (vettid/vettid-agent#236), with the same test (a transient unit with every `[Service]` line of the checker's real unit, `install.CheckerServiceText`, but `Type`, `ExecStart` and `ReadWritePaths`; a test binary, so on Fedora in the default service domain), 50 passes with and 50 without the subject, alternating, every pass
clear; p50 / p99 with the subject: Fedora 44, the slowest supported
desktop, 10.01 / 10.60 s with two sessions and 10.12 / 12.16 s with five
(about 1570 questions either way; 6.56 / 7.06 s and 6.70 / 7.66 s
without); Fedora 45 with two, 1.47 / 1.48 s; Ubuntu 26.04 with two,
1.36 / 1.49 s (the table is AGENT-LINUX-CHECKER §4). Asked by kind, the
number of sessions hardly changes the cost, and the pass fits its 20 s
on Fedora 44 with room to spare; the figures calculated above are for
the earlier pass, which asked each subject.

1. **The waiting process is found without a reply from the hop.**
   - The checker chooses the waiting unit's name,
     `vettid-checker-wait-<id>.service`, with a random id, and gives it
     to the hop. The hop has the member's manager start that unit.
   - Root then reads `/sys/fs/cgroup/user.slice/user-<uid>.slice/user@<uid>.service/app.slice/<name>/cgroup.procs`
     with a bounded poll. A read that returns something is the
     readiness: `stat` gives size 0 for that file always. A missing or
     empty file is "not yet".
   - **The read** (chosen): to the end, at most 64 bytes, and one line:
     the pid in decimal with no leading zero, from 2 to 2^22 (the
     bounds the hop's pipe line had, "The hop as built"). Anything
     else is "could not check". A second line, a repeated one included,
     is "could not check" too. "Exactly one pid" is judged at the first
     read that isn't empty.
   - **The bound** is 5 seconds (chosen, not measured). It counts from
     the return of the hop's start call, inside the hop's own 10
     seconds, and ends early when the hop has ended. None within the
     bound is "could not check".
   - Then the confirmations of "The hop as built" apply, through a
     pidfd, at two moments (chosen):
     - **before this subject's first question:** the start time
       before and after opening the pidfd, all four uids, the exact
       cgroup, that it is alive, `NoNewPrivs` 0, no session, and the
       display session and its kind;
     - **after its last question, through the same pidfd:** all of
       them again. Any difference is "not checked" with
       `checker:hop_subject`.
     These are made in each round of the pass. **A repeated round**
     (the member's sessions changed during one, CHECKER §3.2) starts a
     new hop, ends the earlier one, and confirms that process anew
     (chosen; not in the spec).
     The second moment is needed because the pid can show in
     `cgroup.procs` before the waiting program is executed, and its
     `NoNewPrivs` can change at that moment. **Measured** on systemd
     262: the first pid shows in `cgroup.procs` before the program is
     executed, with `NoNewPrivs` 0, and then 1 under
     `NoNewPrivileges=yes`; so the confirmations wait for the program,
     as the before and after readings already require. Point 4 reruns
     the checks from a unit.
   - So the hop's start passes no descriptor: no pipe, no
     `StandardOutputFileDescriptor`. The connection of its own that
     negotiates descriptor passing stays only for polkitd's
     `CheckAuthorization` with a pidfd.
   - **Measured** on these two hosts only: Fedora 45 (selinux-policy
     45.35) and AlmaLinux 10.3 (selinux-policy 42.1.27), enforcing,
     from a unit in `unconfined_service_t`: the pid was visible in 8
     to 14 ms on Fedora and 4 to 9 ms on AlmaLinux, five runs each.
     Reading `cgroup.procs` there needed no extra rule, and no AVC was
     logged.
   - **Why the passed pipe is dropped (measured):** dbus-broker
     (`system_dbusd_t`) is denied `write` on a `fifo_file` labeled with
     the creator's domain (`unconfined_service_t`), and
     `StartTransientUnit` returns EOF. A socketpair passed the same way
     was not denied. A caller in `unconfined_t` works.
   - **What it can't tell apart, compared with a reply from the hop.**
     In each case the checker still finds a process of the member's in
     that exact cgroup, which is all it confirms today:
     - the member starts a unit of that name first;
     - the member replaces the waiter;
     - the member creates the folder empty (then no pid comes, so
       "could not check");
     - the member moves the waiter out of the folder (then no pid
       comes, so "could not check"; harmless, as it only refuses their
       own check);
     - **new:** a process moved in makes two pids, so "could not
       check". A write by the member itself can't move a process of a
       session scope in (measured), but the member's own manager can
       move processes for the member. Either way the member can only
       refuse the check, which they already can.
   - **What the checker's unit needs** (chosen; point 4 tests it). It
     reads `cgroup.procs` under `/sys/fs/cgroup`, so it has the host's
     cgroup and PID namespaces and no `ProtectControlGroups=private`:
     its unit (AGENT-LINUX-CHECKER §7) sets none of these today, and
     the default (`no`) shows the member's cgroups, so its text gets no
     new line for this (`ProtectControlGroups=yes`, read-only, would
     also do). It opens pidfds and reads the member's `/proc/<pid>`
     files, and starts the hop's transient unit over the bus from root
     with the capability set it has. A confined SELinux domain of our
     own for the checker would need read on `cgroup_t` (not measured).
     The pidfd confirmations haven't been rerun from the unit: point 4.
2. **What is compared at a run's start.** The stored policy part was
   judged on the following, and the helper compares each with the
   present state; a difference makes the part "not checked", and the
   helper asks for a pass, on the schedule of "Who tries again". **When:**
   after the checker's answer to the run's request, right before the
   run starts, and at a proxy's opening and a `check`:
   - D and M, as AGENT-LINUX-CHECKER §5.2 defines them, with the
     stored ones. The part's `boot_id` decides whether M is compared,
     and no run is refused for being the first after a boot ("Who
     asks"). `M` holds the inodes and times of `/run/polkit-1`'s
     entries, which a boot renews, so a part written in an earlier boot
     is compared by D alone until the next pass stores M again
     (chosen). D alone misses a changed mode of an entry; the rule
     stays, since the member can't write these inputs, polkitd reads
     them again at boot, and D covers the content;
   - the stored digests of `/etc/subgid` and `nsswitch.conf`, and the
     local `/etc/group` against the member's subgid ranges, as the
     paragraph on the subgid scan says; the scan itself is not made;
   - the group sources' digest ("Group sources");
   - the content and link targets of each allowed helper program's
     file, and the agent's own build ("What an old clear stands for").

   The kinds of the member's sessions and the service-manager subject
   are not in the part: the checker oneshot's answer to this run's
   request is made afresh, and the helper's own held-groups scan is
   made at the run's start. What the answer says holds for the run's
   start only ("Limits of the pass").

   **How the run start reads the part** (0.1.29; built in part in
   vettid/vettid-agent#239; chosen; not in the spec). Built: the
   part's file, its result, its boot, the marker and the record, the
   build, `/etc/subgid` and `nsswitch.conf` with the local `/etc/group`,
   and the group sources. Not built yet: D and M, and the allowed helper
   programs' files; until they are, the hold stays whatever the
   comparison says.
   - **One view.** The helper looks at the pending marker and the pass's
     record, opens `admin.json` through the pairing folder's chain and
     reads it whole through that one descriptor (owner, group, mode and
     size checked on it), then looks at the marker and the record again
     and walks the path once more: the same folder and the same file
     (device and inode). It keeps the descriptor open while it judges
     the part, and after the last live read (below) it looks at the
     marker, the record and the path once more. Any look that differs
     from the first makes the view unsettled, and the helper reads
     again, once; a second unsettled view is `external:part_view`. So a
     pass that finishes during the comparison, also during its last
     live read, never gives "old part, no marker". A file that is
     missing or can't be used is its own answer at once: it is replaced
     by rename, so there is no older or partial one to fall back to.
   - **The order,** the first difference deciding:
     1. `external:part_missing`: no `admin.json`;
     2. `external:part_unread`: a wrong folder chain, not a regular file
        of the right owner, group and mode, unreadable, or not the
        canonical bytes;
     3. `external:part_not_checked`: the part is not clear itself (an
        admin part too, until its reasons are given);
     4. `external:part_pending`: the boot id can't be read, or is empty
        (an unknown boot is never taken for another boot); or a marker
        stands, or the record doesn't let the part count;
     5. `external:part_build`: another build, or the helper's own build
        unknown;
     6. `external:part_subgid_overlap`, `external:part_subgid_undecided`
        or `external:part_subgid_not_checked`: the subgid rule as the
        paragraph on the subgid scan says;
     7. `external:part_groupsrc`: the group sources' digest differs, or
        they can't be read as the rule needs;
     8. `external:part_view`: no settled view twice (above).
   - **Time.** The helper's own held-groups scan and the comparison
     share one budget, what is left of the run start's bound when the
     scan begins. The time is looked at before each live read, and an
     answer that would be clear after the budget ended is
     `checker:budget`.
   - **The account files** (`/etc/group`, and `/etc/passwd` where the
     subgid rule needs it) are opened without following a link and
     without waiting on a FIFO, and must be regular files.
   - **While `external:policycheck` stands,** the connector gives each
     `external:part_*` code its "not available in this build" text, as
     it does the hold's, since a retry can't clear the run.

   **Is the comparison of polkit's folders cheap?** It reads the
   folders' entries (up to eight folders: `actions` and `rules.d` under
   each of the four, and `polkitd.conf`) and a SHA-256 of each file,
   then compares D and M with the stored values. A stock desktop holds
   a few dozen small `.policy` files and a few `.rules` files (18 to 91
   entries in all on the desktops measured below). The checker's digest
   is bounded at 1 second (AGENT-LINUX-CHECKER §5.2). **Measured
   (0.1.28):** the checker's own digest, the code the helper is to use
   for this reading (D and M: the entries of its inputs, the `actions`
   and `rules.d` folders and `polkitd.conf` under each of the four roots
   of CHECKER §5.2, and a SHA-256 of each file), from a test binary run
   as root, 50 readings cold (the page cache dropped before each) and 50
   warm. The desktops are five of §13's six (Arch is not measured;
   CHECKER §4) and Fedora 45 and AlmaLinux 10.3. p50 / worst, in ms:

   | Desktop | kernel, polkit | entries | cold | warm |
   |---|---|---|---|---|
   | Ubuntu 26.04 | 7.0, 127 | 85 | 4.7 / 7.3 | 0.94 / 1.25 |
   | Ubuntu 24.04 | 6.8, 124 | 70 | 3.7 / 6.2 | 0.62 / 0.76 |
   | Fedora 44 | 6.19, 127 | 91 | 6.8 / 8.5 | 1.07 / 1.26 |
   | Fedora 45 | 7.2, 127 | 75 | 5.8 / 7.4 | 1.07 / 1.32 |
   | AlmaLinux 10.3 | 6.12, 125 | 18 | 0.91 / 8.6 | 0.27 / 0.44 |
   | Debian 13 | 6.12, 126 | 59 | 3.4 / 4.4 | 0.69 / 0.82 |
   | Debian 12 | 6.1, 122 | 53 | 3.0 / 4.5 | 0.62 / 0.73 |

   With 50 readings, p99 is the worst. These are VMs on an arm64 host
   with a virtio disk; a spinning disk reads more slowly cold, but even
   a hundred times these would stay under the digest's own bound of 1 s
   (estimated, not measured). It
   fits the bound of a run's start (§11.3) with room to spare, so D and
   M are compared in full at each run's start, with no cached short
   cut.
3. **The checker ended from outside.** The two calls that send a
   descriptor are now one: polkitd's question with the subject's
   pidfd. If the checker ends during it (killed, or by its unit's
   limits), it writes no result, and the helper's wait ends as
   `checker:timeout` (AGENT-LINUX-CHECKER §4): the run is refused,
   never clear. A pass that lives and gets an error answers "not
   checked". Nothing of this subject is stored, so no record or marker
   is involved (those are the policy-check pass's, "The pass's record
   and the pending marker"). A pass doesn't repeat an attempt that was
   killed; the two agreeing checks and the new question after a digest
   change stay (CHECKER §3.2, steps 3 and 4). **The hop's ends.**
   Without the pipe the hop no longer notices that the checker is
   gone. For a normal end, the checker stops the hop by name, and the
   hop stops its waiting unit. For a killed checker both units stay
   until their own limits: the waiting program ends at 25 seconds by
   itself, the hop then sees its waiting unit gone at its next look
   (once a second) and ends, and `RuntimeMaxSec=30` ends either. So
   both can stay up to about 30 seconds; the 10 seconds of the hop's
   unit are only its start bound. A killed checker also leaves its
   request, so the path unit starts another pass, and each pass leaves
   its two units for up to 30 seconds, until the helper gives up at
   22 seconds (CHECKER §4). That is safe: the run is refused, never
   clear. **The result comes before the hop's cleanup:** the checker
   writes it first and then stops the hop, which takes up to 5
   seconds, so a manager that stalls costs a pass up to 5 of its 20
   seconds.
4. **The pidfd checks to rerun from a unit** when C7g2b1 is built, on
   Fedora 45, AlmaLinux 10 and Ubuntu 26.04 (each with the checker
   oneshot's real unit, enforcing where SELinux is on):
   - the pid of `cgroup.procs` opens as a pidfd, and its start time is
     the same before and after;
   - all four uids read as the member's;
   - the cgroup line is exactly the waiting unit's place;
   - the pidfd shows the process alive, and dead once it ended;
   - `NoNewPrivs` reads 0 for the waiting process, at the first read
     after the pid shows and after this subject's last question;
   - the hop starts from the real unit as it does from a root shell:
     its capabilities, `NoNewPrivileges`, `PrivateNetwork` and the
     manager's SELinux context;
   - the process is in no session, and the display session read before
     and after is the same one;
   - no AVC, and the sandbox of the unit lets all of these through;
   - a pass with the subject stays within the budget, as the table of
     CHECKER §4 says for the VMs.
5. **What the helper does with "not checked".** It requests a pass as
   "Who tries again" says, and refuses the run with the text of its
   code; an `external:policycheck` hold stays until the list above is
   done.

**How the package records are read.** The package manager used is the
one whose database owns polkitd's own program; none, or more than one,
is "could not check polkit". Each path is resolved through its
symbolic links: each link on the way must be listed by a package (except the alternatives steps of "Linked action files" above; for
a path an rpm package lists as `%ghost`, as Fedora's FirewallD lists the
`.policy` path that its own install turns into a link, the package that
lists it; measured on Fedora 44, rpm 6.0.2: such a listing covers only
the link, and the link's destination is checked by itself, as every
final file is), and the
final regular file must be owned and unchanged. rpm and pacman record
a link's target, which is compared, so a link passes by its target
even with no digest recorded for it; dpkg doesn't, so each link's target
string is recorded in `admin.json` with the digests, and a changed one
counts as a changed file. A `%ghost` link with a recorded target has it
compared; whether one is recorded depends on the package, not on rpm's
version (on AlmaLinux 10.3 FirewallD's path is an ordinary link, not a
`%ghost`). "Could not check" too:
a regular file with no recorded digest (dpkg with no `md5sums` entry
for it, rpm's `%ghost` or `%verify(not filedigest)`, an `mtree` entry
with no `sha256digest`, or no `mtree`), and a file more than one package
claims. For rpm (the lead's call, GC #36490): the owner from `rpm -qf`, then that
package's records from `rpm -q --qf`, asked by the full name, epoch,
version, release and architecture the first answer gave, so that an
update between the two gives "could not check", never a mix; one record
for that name, the same in its header. Both run as `/usr/bin/rpm` with
`--dbpath` the database folder checked, `LC_ALL=C`, `PATH=/usr/bin`, `/`
as the working folder and no `HOME`: with a `HOME` rpm reads
`~/.rpmmacros` and `~/.config/rpm`, and without one it looks for
`.rpmmacros` in the working folder (measured on rpm 4.14 to 6.1), which is
why that folder is `/`. Names and link targets are printed raw, for every
rpm version alike (rpm's `:json` exists only from 4.20); the answer's
fields are separated by the control bytes 0x1f (after each element) and
0x1e (after each section), and a section of eight counts that rpm itself
makes (`:arraysize`) comes before the arrays. The bytes of a name can only
add separators to what rpm prints, never take one away, so the answer is
read only when it has exactly its sections, all eight counts are equal,
and each array holds exactly that many elements before it is split;
every name must be non-empty, and every name and link target valid UTF-8
and free of control characters (0x00 to 0x1f, 0x7f; a regular file's
target is empty). Sizes come from `LONGFILESIZES`, so the record of a
file over 4 GB is read too (measured on 4.19.1.1 and 6.1.0); the file
itself is over the 1 GiB that is hashed, and stays "could not check". "Could not
check" too: anything on rpm's standard
error or a failed run, an answer that doesn't read as above, a digest
algorithm other than MD5 and SHA-256 (none
recorded is MD5, as rpm's own default; chosen), a file whose
`FILESTATES` isn't normal (replaced, not installed, wrong color: the
package's digest doesn't cover what is on disk), a path the package
lists twice, and a path that a package only `Provides`, which `rpm -qf`
also answers with (refused either way). A file rpm left uninstalled (a
`--excludedocs` install) or that another package replaced is not in
`rpm -qf`'s answer for that package (measured for the uninstalled one on
4.19.1.1 and 6.0.2), so with no other owner it counts as not owned. The digest and size are
compared, the size not when
`%verify(not size)` says so; mode and time never; a `%config` file whose
digest differs counts as changed. A link's target is compared with
`FILELINKTOS`. A recorded name under `/bin`, `/sbin`, `/lib`, `/lib32`,
`/lib64`, `/libx32` or `/libo32` is read as its `/usr` path when that
folder is a link whose target is exactly `usr/<name>` (chosen, measured:
Fedora lists its kernel modules under `/lib/modules`). The check
waits for rpm's transaction lock (`%_rpmlock_path`, probed with
`F_GETLK` for a read lock, which sees only the write lock a transaction
takes: the lock file is readable by every user, whose own read lock
must not count as a transaction; dpkg's lock files are root's alone,
0640, on Debian 12 and 13 and Ubuntu 24.04). A user can still hold the
check up another way: a read lock on the database's shared-memory file
(`rpmdb.sqlite-shm`) makes even root's `rpm -q` fail, so the check is
"could not check" while it is held. That is rpm's own limit, and it
fails closed. `rpm -q` doesn't
take the lock, but as root it does write: it creates the database's
`-shm` and `-wal` files (and `.rpm.lock` on 6.0.2, `.keyring.lock` on
6.1) when they are missing,
and with them missing on a read-only database folder it fails with an
error, so the check is "not checked" there (measured on 4.19.1.1 and
6.0.2). The database files compared before and after the read are the
main file (`rpmdb.sqlite`, `Packages.db`, `Packages` or `data.mdb`) and
`rpmdb.sqlite-wal` (chosen); they and their folders must be root's and
not writable by group or others, else "not checked". (0.1.31) The
comparison can't see a rewrite of the main file at the same size in
the same tick of the file system's clock: an rpm transaction copies its
pages into `rpmdb.sqlite` in place at its end and leaves the
`-wal` file empty, which counts as absent. That needs two writes in one
tick with the look between them. The lock, probed after the read,
shows only a transaction still running then; one that ended before is
left to the comparison. What is left is harmless (chosen): only root can write the database; a package's
records are one header, asked for by its full name and checked against
it; and the file is hashed against those records. So at worst `rpm -qf`
misses a second package that also claims the path, since its index
lookup and each header are read separately (rpm 4.20). The limits are
chosen: 256 MiB for each output of one rpm run (not for a whole pass),
2,097,152 files for one package, 64 packages for one path, and 60 s for
one run of rpm, which is then killed at once (2 s more are only the
wait for its exit and its open outputs). (0.1.14) A pass has an
overall deadline of 10 minutes (chosen),
and within it is bounded by its parts: in the usual case, one owner
for each path and nothing asked twice, about 3 + P + K runs of rpm,
where P is the paths checked (each input and up to 40 links on its way)
and K the packages that own them (choosing the package manager can
repeat its own questions); one wait for the lock, of at most 5 minutes
for the whole pass; and up to 1 GiB hashed for each file. The deadline
reaches every part through the caller's context: a running rpm or
pacman is killed at once, and every loop over files stops. Every wait
takes the lesser of its own limit and the time left. A round that ends
"not checked" for the package check as a whole (the lock, no package
manager, a database that can't be read) is recorded at once for every
pairing, with no second round: so a stale lock reads `pkg_locked`, and
the text can name the file. A run works out every pairing's result, compares what it read, and then writes (0.1.21;
"Limits of the pass"); the deadline touches only those not yet written.
Running out of it makes their policy part "not checked"
(`policycheck:deadline`), written with 60 seconds of its own, never
with the time that ran out. The 60 seconds are one absolute end for all
the late writes together: the pairings whose lock is free are written
first, then the pass goes round again for the others. The pairing whose
last policy part that wasn't `policycheck:deadline` or `policycheck:read_changed` is oldest goes
first, in every pass (a deadline doesn't move a pairing's place, or the
same pairings would run out of time every pass). So no pairing waits
behind others for ever: its turn comes, pass by pass, as the ones
before it are written. This is about the order, not about time: with
very many pairings or very slow checks every first check can come
before the first write, and a pass can still end with
`policycheck:deadline` for every pairing (§11.4, "Limits of the
pass").
The unit's `TimeoutStartSec=720` is 600 + 60 + 60 seconds: the pass
(all its runs, with one lock allowance of 300 seconds inside it, not
one for each run), the late writes (one end of 60 seconds from their
first use, for all the runs together), and 60 of margin, so that
systemd's kill never comes before the pass's own end: its worst case
is 660 seconds (0.1.21). A result that is finished when the pass's
deadline comes first is written under the late end, not dropped. **If that
write fails too** (the pairing's lock not free within the 60 seconds,
the unit killed), `admin.json` stays as it was: its writes go through a
temporary file and `rename`, so it is the old file or the new one,
never part of either. A pairing folder without its `lock` file is such
a failure at every pass (the pass opens the lock and never makes it):
that pairing keeps its marker and every pass's record keeps no end,
until the file is there; `install` is what makes it (0.1.25; item 6 of
"Before `external:policycheck` is lifted"). **What an old clear stands for.** It holds for what was
checked, and only so far as the helper can tell. *Compared at each run
start and proxy's opening* (a difference makes it "not checked"): D and
M, `/etc/subgid`, `nsswitch.conf` and the group
sources' digest (§11.4, "Group sources"), the content of each allowed
helper program's file and its link targets (not a package digest: the
helper runs no package manager), and the agent's own build (chosen: a
stricter list in a new build must not inherit an old clear). *Only as
last seen:* the package records and
netgroups (`isInNetGroup` is still allowed, and the group sources say
nothing about them). It still holds for the same files, since the two
checks that wrote it agreed on them. **The pass's record and the pending
marker**
(chosen) keep a failed write, or a pass that dies, from hiding behind
an old clear. `/var/lib/vettid-policycheck/last-pass` is the record of
the pass: the boot ID, and the start and the end in `CLOCK_BOOTTIME`.
The pass writes it at its start (with no end) and at its end, through a
temporary file, `fsync` and `rename`, with the folder synced. The
helper reads a record with no end that is from another boot, or older
than 720 seconds, as a pending marker for every pairing. `pending-<n>` stays (root-only, outside
the pairing's lock, in the same folder): the pass sets it for every
pairing a run will write, before the run's first write and before the
wait for its lock, synced in the same way, sets it again after the lock
is taken, and removes it only after the last comparison of what the
pass read found no change (0.1.21; "Limits of the pass"), not when the
write succeeds. Only "doesn't exist" means "no marker": an
error, or a missing `/var/lib/vettid-policycheck`, counts as one. A
marker that can't be set: the pass still tries its write, logs it, and
leaves its record without an end. (0.1.21; chosen; not in the spec) At
the first pending marker that can't be set (before the pairing's
write, or again after its lock is taken), in a normal run and in a
settled one, the pass also removes `last-pass`, as in the rule for a
full disk below, so that a clear written beside the failed marker
doesn't stand, until the last comparison, under a record with no end
that is of this boot; if that removal fails, the next marker that
can't be set tries it again. A pairing whose marker can't be set while
`last-pass` can't be removed either gets no clear in that run, since
nothing would cover it: its `admin.json` is removed, or kept as it was
if its marker is already on disk; a result that is not clear is still
written. **A new pass keeps the trace of one
that died:** a pass that finds a record without an end sets
`pending-<n>` for every pairing it lists, synced, before it writes its
own start, except for a pairing whose policy part already lifts that
record (above). **When nothing can be written** (a full disk, say): if
the record's start can't be written, the pass removes `last-pass`, and
a missing record counts as a marker for every pairing, whatever the
boot, which no part lifts, only a pass (0.1.16); if a pairing has a
result that isn't clear
and neither its marker nor its `admin.json` can be written, the pass
removes that `admin.json`, which already reads as "not checked". It
logs both. The record and the marker are on disk, not in `/run`, so
that a failed write or a killed pass followed by a reboot doesn't let an
old clear stand. While a marker is there the helper reads the policy
part as "not checked" and asks for a run, also when every code in the
old part is one that never asks. A finding whose write fails is then
never lost behind an old clear.

**What the pass does with errors** (0.1.16; chosen; as built).
- Only "doesn't exist" (ENOENT) for `/etc/vettid-agent` means there are
  no pairings. Any other error opening or listing it removes no marker
  and writes no result, and is logged. A failed listing removes the
  record, whatever it was.
- **The record's rule** (chosen). A missing `last-pass` counts as a
  marker for every pairing, whatever the boot, and no part lifts it;
  only a pass does. Removing it is therefore the strictest state, and it
  works on a full disk. At a pass's start, before the listing or any
  lookup, an ended record gets the new start (without an end), and
  every other one is removed; if the start can't be written, the record
  is removed too. The pass then lists, sets the marker for every pairing
  that a record without an end, read before the removal, stands for
  (for a missing or unreadable one: all of them), and then writes its
  own start. A pass killed in between leaves no record. A marker that
  can't be set means the start is not written: the record stays
  removed.
- A pairing is gone only when its path is ENOENT or ENOTDIR, or names
  another device and inode than the one listed. Any other error, and a
  `lock` that is missing or replaced, keeps the marker, counts the
  pairing as failed, and is logged.
- With a full disk and a lock held to the end: when the late round
  gives up on a pairing whose marker isn't on disk, it removes that
  pairing's `admin.json`, which reads as "not checked", as above. So
  does a pairing that is skipped, or whose member changed in place,
  when its marker can't be set and none is on disk.
- No wait sleeps past what is left of the lock allowance.
- `pending-<n>` goes with its pairing at uninstall (AGENT-LINUX-CHECKER
  §2).

**Limits of the pass** (0.1.16; said plainly).
- With very many pairings or very slow checks, all first checks come
  before the first write, so a pass can end with `policycheck:deadline`
  for every pairing.
- Measured: a change that a watch sees while a pass is running starts
  no second pass after it (the oneshot is "activating" while it runs,
  so the trigger is not queued), and the pass sees only what it reads
  after the change. **What catches it** (0.1.21; chosen; not in the
  spec) is a comparison of what the pass read with what it reads again.
  - **What is compared:** every file's content, every link's target
    (a chain of links is noted by its first link and its final file
    only; chosen), every folder's listing (its names), and the owner,
    group and mode of each, with the account file (`/etc/passwd`),
    compared by each line's name, uid and gid only, and every absence
    included. A file that is not
    regular is not read. A folder listing cut at its limit, or a read
    through a descriptor whose path can't be read, counts as changed.
    Each run has new subgid scanners.
  - **One decision for each run.** A run works out every pairing's
    result first, and compares before its first write. If anything it
    read has changed, the run is held: it writes nothing, not even the
    late writes, and its record stays open, even if what changed is
    back as it was. The pending markers of every pairing to be written
    are set before the first write, and removed only after a last
    comparison that found no change.
  - **Reruns.** A held run is followed by another, at most twice more,
    all within the pass's one deadline, and a rerun starts only with 30
    seconds of that deadline left (chosen). If the last run is still
    held, or no rerun can start, every pairing's part is written "not
    checked" with `policycheck:read_changed`, as far as the late end
    allows (when it is used up nothing more is written, and the markers
    stay), and its pending marker is kept, so that nothing read as it
    changed stands as a clear. A run that wrote is followed by another
    too, if the comparison after its writes finds a change. The
    part's order is that of a `policycheck:deadline` part (above), and
    the helper asks for a new pass as for any "not checked" ("Who tries
    again").
  - **The writes** (0.1.21; chosen; not in the spec). The pairings whose
    lock is free are written first, with no wait. The locked ones are
    tried again round by round under one wait of 30 seconds for all
    of them together, and then, if the pass's time ran out, under the
    late end; the 300 seconds below are the package lock's. A lock held for the whole
    wait leaves that pairing failed, with its marker.
  - **Time.** The pass has one lock allowance of 300 seconds, inside its
    600, and one late end of 60 seconds, for all its runs together,
    clamped to the pass's start plus 660 seconds, so that the time of
    the comparisons falls in the margin: its worst case is 660 seconds,
    60 under `TimeoutStartSec=720`. A
    finished result whose pass deadline came first is written under the
    late end.
  - **What stays out:**
    - a change made after the last comparison, before the service ends;
    - a change made and undone around a read (it takes root);
    - a file over 8 MiB, such as an rpm database, which is compared by
      its size, inode, times, owner and mode, not by a hash (chosen);
    - what is not noted: the answers of `getent` and netgroups, what
      child processes read, the manager subject's live state (the
      checker asks it afresh for each run's request, and a change after
      that answer is as any later change), and the write's own reads
      (the pairing's lock, its marker and its `admin.json`; chosen).
  - The helper's comparison at each run start of the digests D and M,
    the subgid scan, `nsswitch.conf` and the group sources with the
    ones the part was written for (C7h) stays; it asks for a pass, so
    no clear counts before C7h is in.
- A stuck lock keeps its pairing at the front.
- An install during a pass may wait for the next trigger.
- (0.1.18) `pkg_locked` names the lock file in `detail` (below).

**Who tries again.** The helper requests a new run when it finds the
policy part "not checked", whatever the code, or a pending marker. It
makes the request when it checks (a run start, a proxy's opening or a
`check`), not by a timer. No code exempts a part, and a digest
mismatch asks too (0.1.20: the member's service-manager subject is
asked by the checker oneshot at each run, so the part has no code of
its own for it). The
schedule is at most one request a minute for the first five minutes
after the first one, then at most one in ten minutes, so a reason that
lasts doesn't cost a pass every minute
(AGENT-LINUX-CHECKER §3.6), with three conditions:
- the first request's time restarts only at a "clear" or "admin" part
  whose digests all match and with no pending marker;
- requests that arrive during a pass are answered by one more pass, not
  one each;
- the ten minutes count from the end of the last pass, read from the
  pass's record above. A record from another boot, or with an end in
  the future, counts as long ago. The helper also counts ten minutes
  from its own last request, so a missing or unfinished record doesn't
  make every check ask; the first check after a cause appears does ask,
  (0.1.30) unless the helper's own last request is less than a minute
  old.

A reason that ends by itself (a deadline, a
lock that stayed held, a user's read lock on `rpmdb.sqlite-shm`, records
that changed during the read, two rounds that didn't agree, a pairing's
configuration repaired) changes no digest, so nothing else would start
the oneshot before the next change or boot. For
pacman: run with `LC_ALL=C`, the owner from `pacman -Qqo <path>`, the
database path from `pacman-conf DBPath`, and the package's `mtree`
(gzip), found through the local database entry whose `desc` names that
package (`%NAME%`) at its installed version, never by a name prefix,
parsed as mtree(5) says (`/set` defaults, `\ooo` escapes,
continued lines), each entry's leading `./` stripped before it is
matched with the path. Two local database entries with the same
`%NAME%` are "could not check". Its SHA-256 and size are compared and the
modification time ignored (`pacman -Qkk`'s verdict isn't used: it also
flags a changed time alone); a `backup=` file (configuration pacman
keeps across upgrades) whose digest differs still counts as changed. A
package built locally (`makepkg`, the AUR) counts as owned, as pacman
records it, as one installed from a local file does with dpkg or rpm.

**When the policy part is clear** (0.1.23; as vettid/vettid-agent#230
built it; the codes and the form of the build chosen; not in the spec).
The policy part is no longer seeded with `external:policycheck`: the
policy-check oneshot leaves the part open and finishes it in one place,
and the run helper's own hold stands as before. A policy part is clear
only if every one of these holds:
1. no not-checked code is in it: nothing the pass could not read, no
   package check that wasn't made (the lock, the package manager, the
   database, a folder), and no file that couldn't be judged;
2. no admin reason is in it;
3. the scan of polkit's rules was completed and is bound to D and M,
   both in the part, read between two readings that agreed on D and M.
   A completed scan stands with its verdict as recorded, because the
   run start gives the exact group rule for `found` and `undecided`
   ("Rules that reach the process" and the group scan), but only with
   one of these pairs of verdict and reason (a closed list: a reason
   not on it, a new one included, is not clear until it is added):
   `none`, recorded with no reason; `found` with `absence_grant` or
   `early_return`; or `undecided` with a reason about the content of a
   file that was read in full (`parse`, `unterminated`, `template`,
   `regex`, `escape`, `html_comment`, `unicode`, `unknown_token`,
   `unknown_call`, `eval`, `alias`, `loop`, `helper`, `computed`,
   `group_name`, `neg_group`, `nonyes_group`, `admin_group`,
   `return_newline`, `deep`). A reason about a file or folder that
   wasn't read or trusted (`gone`, `untrusted`, `too_large`,
   `too_many`, `not_regular`, `symlink`, `read`, `hidden_name`,
   `encoding`) is not on it; such a file is also refused by condition 4.
   A scan that was not read, has no digest, whose files changed, that
   was canceled or never set, or that failed itself
   (`polkitscan:internal`) is not completed, and is not clear either;
4. no rules file can reach the process: the code
   `policycheck:rule_reaches_process`, with `<path>:<line>` as its
   `detail`, is not in the part. It comes from the same scan, so it is
   bound to D and M; a rules file that is untrusted, gone, unreadable,
   too large, not regular or a link is one of them;
5. the subgid scan is clean, bound to the digests of `/etc/subgid` and
   `nsswitch.conf` in the part;
6. D, M and the digests of `/etc/subgid`, `nsswitch.conf` and the group
   sources are all in the part;
7. the agent's build is recorded;
8. the round it comes from did not end early (a pass that ran out of
   time writes `policycheck:deadline`, as above).
A clear part holds no `detail`. A part that fails any of them is not
checked, **and always names why**: when nothing else in it does
(condition 1), the first of conditions 3, 5 and 6 that failed adds its
code, and the build adds its own whenever it isn't recorded. A rules
verdict without D and M, or a scan without its digests, is made
undecided first. The reader's rule stays, as the subset rule says: fewer groups are
accepted only under `none`, with matching digests. **The stamps.** A clear part holds `boot_id` and
`written_boottime` greater than 0, since the run start decides by the
boot's id whether M is compared. When the writer can't make them, the
part is written not checked with `policycheck:stamp` instead. **The
format** refuses a clear part whose rules verdict and reason aren't on
condition 3's list, a clear part with no `build`, and a clear part without both stamps.
- **The build** is the field `build` of the policy part: at most 128
  bytes of printable ASCII (a space is allowed), made from
  `<version>/<commit>`, with `/devstack` after it for a build that is
  never a release. A build whose commit is unknown, or whose tree has
  uncommitted changes, can be two different programs under one name, so
  it gets no text, and a text over 128 bytes or one that isn't printable
  ASCII is left empty too: the part is then never clear
  (`policycheck:build`); a stamped release is not affected. The build
  is named only in the parts that come through the package check: the
  parts for the deadline, a `service.json` that can't be read, a
  disagreement between the two rounds and a read that changed hold none.
  It is compared between the two package rounds with the rest of the
  part, so a round that read another build disagrees. An `admin.json`
  with no `build` (one an earlier build wrote) is refused as not in the
  format, its other parts are read as not checked, and it is replaced
  once, by the next pass's part.
- **The five codes** (chosen; not in the spec, which has the part "not
  checked" and no code for these). `policycheck:rules` is written when
  the scan of polkit's rules was not completed, or its verdict and
  reason aren't on condition 3's list, or D or M is missing. `policycheck:scan` is written when the subgid scan isn't
  clean, which includes a missing digest of `/etc/subgid` or
  `nsswitch.conf`. `policycheck:digests` is written when the group
  sources' digest is missing. `policycheck:stamp` is written when the
  boot's id or the time couldn't be read as the part was written.
  `policycheck:build` is written when the build isn't recorded. No
  member text is set for them yet: nothing reads the policy part at a
  run's start until item 7 of "Before `external:policycheck` is lifted",
  which sets their texts.

**Texts of the policy part's codes** (0.1.14, chosen). The text a
refusal shows for each code, in the connector's words:
- `pkg_locked`, given also when the records changed during the read
  and when a package manager's clock couldn't be read: "The package
  database was locked (`<file>`), so this computer's administrator
  settings could not be checked, and this run or proxy is refused. Try
  again in a few minutes. If it stays, tell your administrator."
  Without a file: "The package database couldn't be checked, so …",
  the rest the same. (0.1.18; both wordings for the owner's approval,
  since a lock file can stay behind after its program ended, as
  pacman's `db.lck` does, and the code also covers the clock and changed
  records, so "busy" could be untrue.) The path is carried in the
  result's `detail`, and is the lock's own path from the fixed list of
  §11.4, never a text read from a file.
  (0.1.18; the list chosen; not in the spec) The list:
  `/var/lib/dpkg/lock-frontend`, `/var/lib/dpkg/lock`,
  `/var/lib/rpm/.rpm.lock`, `/usr/lib/sysimage/rpm/.rpm.lock` and
  `/var/lib/pacman/db.lck`. The detail is the lock that was seen held,
  only if it is exactly one of these; when both of dpkg's are held,
  `lock-frontend` is named. pacman's lock folder comes from its
  configuration, so a pacman whose database lies elsewhere gives
  `pkg_locked` with no detail. An rpm database outside the two folders,
  or reached through a link, ends as `pkg_database` before any lock is
  looked at (rpm on Debian probably too; not measured). The records
  changing during the read, and a clock that can't be read, give no
  detail either. The rule-reach result keeps its place: the lock file
  is withheld whenever `policycheck:rule_reaches_process` is among the
  codes, with or without its detail (`pkg_link_outside` comes only from
  a completed round, so never beside `pkg_locked`).
  Whoever shows the sentence names a file only if the `detail` is on
  the list and neither `policycheck:rule_reaches_process` nor
  `pkg_link_outside` is among the codes. `admin.json` itself accepts
  any safe text in `detail` beside those two codes, a lock path
  included, as files written before this version may hold.
  Not shown yet: the connector has no `pkg_locked` sentence, and the
  run helper forwards `detail` only for three other codes; both come
  with the connector's texts;
- `policycheck:deadline`: "Checking this computer's administrator
  settings took too long, so this run or proxy is refused. Try again in
  a few minutes. If it stays, tell your administrator.";
- `policycheck:read_changed` (0.1.21; proposed; waiting for the owner):
  "This computer's settings or software changed while they were being
  checked, so this run or proxy is refused. Try again in a few minutes.
  If it stays, tell your administrator.";
- `policycheck:config`: "This pairing's configuration could not be
  read, so this computer's administrator settings could not be checked
  and this run or proxy is refused. If it was just repaired, try again
  in a minute. Tell your administrator.";
- a group source that isn't the local group file: the two texts of
  "Group sources" above;
- `external:policycheck`: the connector's "not available in this build"
  text (above).

A distribution with none of `dpkg`,
`rpm` and `pacman` is not supported by the separate-account mode (§1,
the README). An action **refuses** when polkit
authorizes the member for it without a password and either
- the default for that kind of subject is `auth_admin`,
  `auth_admin_keep`, `no`, `auth_self` or `auth_self_keep` (a grant the
  stock defaults don't make: one over `auth_self` lets code act as if
  it had the member's password, a rule making `change-own-password`
  `yes` lets it set the password and then use sudo), and
  its action id isn't on the allowlist below (so mounting a USB disk or
  powering off, `yes` for an active session, refuses nothing). An entry
  for a helper that names its action id (gvfs's helper under its gate,
  pinned to `org.gtk.vfs.file-operations-helper`; Fedora's opt-out;
  `org.gnome.controlcenter.set-keyboard`) is on this case's allowlist;
  a helper listed only by its program (the settings daemon's backlight
  and Wacom helpers, mutter's backlight helper, update-notifier's lock
  check) and the two key tests allowed by id are exempt only from the
  next case, and their actions' defaults still count here; or
- it runs code as root, whatever its defaults, except the named ones
  whose recorded default is `yes` for that kind of subject, which are
  reported (and refuse for another kind): `sysupdate1.check`, and, from
  systemd v259's own policy files, `allow_active` `yes` for
  `sysupdate1.update` (a newer signed version only;
  `update-to-version` stays `auth_admin` and refuses),
  `machine1.host-login` (a login prompt only) and
  `home1.update-home-by-owner` (it needs the owner's own password; the
  lead's call, GC #16601), and `machine1.register-machine` (it names to
  machined a machine the caller already runs; reaching into it needs
  `shell` or `login`, which refuse). Not recorded, so they refuse: the
  `allow_active` `yes` that systemd v261 and later (Arch today)
  (`src/sysupdate/org.freedesktop.sysupdate1.policy` is byte for byte
  the same at the `v261` and `v262.2` tags of systemd's repository)
  give `sysupdate1.cancel-check`, `cancel-update`,
  `cancel-update-to-version` and `cancel-vacuum`. A cancel only stops a
  running update job, but it can be repeated, so anything running as the
  member, an agent's runs included, could keep every update, security
  fixes included, from ever installing (the owner, GC #16894; the rules
  file makes them ask). Also not on the allowlist, for the same reason
  (the owner's a, GC #16914): PackageKit's `trigger-offline-update` and
  `trigger-offline-upgrade`, which always refuse, since PackageKit's
  offline `Cancel` checks the same action as the trigger
  (`pk_engine_offline_get_action_id_for_role` in `src/pk-engine.c`);
  `clear-offline-update` only clears the results message, so it stays a
  stock `yes`. Those that refuse: `pkexec`
  (`org.freedesktop.policykit.exec`), `org.freedesktop.systemd1.*`
  units and environment (`manage-units`, `manage-unit-files`,
  `set-environment`), `machine1`'s shells, logins, machines and images,
  `portable1.attach-images`, the actions of `import1`, `sysupdate1` and
  `home1`,
  `udisks2`'s `open-device-system`, `modify-device-system` and
  `modify-system-configuration`, `org.libvirt.unix.manage`, PackageKit's
  `package-install-untrusted`, `package-downgrade`,
  `system-sources-configure` and
  `system-trust-signing-key`, aptdaemon's `install-file`,
  `install-or-remove-packages` and `change-repository`,
  `io.snapcraft.snapd.manage`, `org.freedesktop.accounts.user-administration`,
  dnf5daemon's `org.rpm.dnf.v0.rpm.execute_trusted_transaction` and
  `org.rpm.dnf.v0.rpm.Repo.confirm_key` (Fedora's package grant, below),
  and its `org.rpm.dnf.v0.rpm.execute_transaction`,
  `org.rpm.dnf.v0.rpm.Repo.conf_write` and
  `org.rpm.dnf.v0.base.Config.override` (not granted on Fedora 44),
  FirewallD's `all`, `config`, `direct` and `policies` (`direct` and
  `config` are raw rules passed
  to the firewall as root; firewalld passes an iptables
  `--modprobe=<program>` through unfiltered, measured not to run it on
  Fedora 44's kernel, which loads the module itself first, but that is
  the kernel's behavior, not a rule), and every action with the
  `org.freedesktop.policykit.exec.path` annotation whose program isn't
  on the allowlist, and isn't allowed with that action's id (the reason
  then names the program, not a rule).

**Implied grants** (the lead's calls, GC #16589 and #16601). An action
refused only under the first case above (its default `auth_admin*`,
`no` or `auth_self*`, not on the allowlist), granted while a granted action for the same subject
implies it (`org.freedesktop.policykit.imply`), is judged by that
implying grant: accepted when that grant is accepted on its own
(allowlisted with its condition met, recorded `yes` for that kind, or
`yes` by its own default for that kind, so not counted under the rule;
a kept authorization isn't), refused otherwise. An action that refuses
whatever its defaults stays refused, whatever implies it. One level
only, as polkitd follows an implication: it doesn't follow the implying
action's own. Measured: `login1.set-wall-message` comes with `power-off` and
`reboot` (`yes` for an active session), and `hostname1.set-machine-info`
with the allowlisted `set-static-hostname`.

**The allowlist** holds stock grants measured not to run a program the
member chooses as root (the measurements are in §13; the list lives in
the code with a test that names each, and changes only by a revision of
this note):
- Ubuntu 24.04's `policykit-desktop-privileges` and GNOME's rules for
  `sudo`, `admin` and `wheel` in an active local session: `udisks2`'s
  `filesystem-mount-system`, `encrypted-unlock-system` and
  `filesystem-fstab`; `timedate1`'s `set-time`, `set-timezone`,
  `set-local-rtc` and `set-ntp`, and the desktops' date-and-time
  actions (`org.gnome.controlcenter.datetime.configure`,
  `com.canonical.controlcenter.datetime.configure`,
  `org.kde.kcontrol.kcmclock.save`,
  `org.mate.settingsdaemon.datetimemechanism.settime`); `locale1`'s
  `set-locale` and `set-keyboard`; `bolt`'s
  `enroll`, `authorize` and `manage`; `fwupd.update-internal` only while
  fwupd's `OnlyTrusted` isn't off in any configuration file fwupd reads
  (`/etc/fwupd/fwupd.conf`, its mutable copy under `/var/etc/fwupd/`,
  an older `daemon.conf`; otherwise it installs unsigned system
  firmware, and refuses); the
  hibernate actions (`org.freedesktop.login1.hibernate`,
  `handle-hibernate-key`, `hibernate-multiple-sessions`,
  `org.freedesktop.upower.hibernate`); `org.gnome.cpufreqselector` and
  `org.mate.cpufreqselector`;
  `com.ubuntu.whoopsiepreferences.change`; `cups-pk-helper`'s
  actions for `sudo` and `lpadmin` that can't add a printer from a
  file, by exact id, derived from the methods' own checks in
  cups-pk-helper 0.2.6 (Ubuntu's; GNOME's control center recommends the
  package, so a stock Ubuntu 24.04 desktop has it):
  `org.opensuse.cupspkhelper.mechanism.` `class-edit`, `devices-get`,
  `job-edit`, `job-not-owned-edit`, `printer-enable` and
  `printer-set-default`. `PrinterAddWithPpdFile`
  opens the path the caller gives as root (only the config-file get and
  put switch to the caller's ids), and its check accepts any one of
  `all-edit`, `printeraddremove`, `printer-local-edit` or
  `printer-remote-edit`; so those four refuse until the rules file below
  makes them ask (owner a, GC #16381; the lead's call, #16397).
  `server-settings` refuses with them, and the rules file covers it too
  (chosen): it lets the member replace `cupsd.conf`, read with the
  caller's ids and sent as root, and whether a directive still accepted
  there (`SetEnv` reaching a backend cupsd runs as root, say) gives root
  isn't measured; the cost is a password prompt for print-server
  settings.
  `class-edit` stays: its check falls through to the printer check only
  for a name that isn't a class, so it can't reach that method on its
  own (renaming a class re-adds a printer only for a name that is no
  longer a class, and then from the temporary PPD the helper itself
  fetched, never a path the caller gives);
- `hostname1`'s `set-hostname` and `set-static-hostname`, **only with
  §11.1's rule that a `NOPASSWD` rule for any host counts** (the lead's
  condition, GC #16332): otherwise setting the host name could make a
  host-scoped rule apply. With a network source for sudo rules in
  `nsswitch.conf`'s `sudoers` line (read as sudo reads it, without
  regard to case; LDAP, sssd), whose host-scoped rules can't all be
  read, they leave the allowlist and refuse, and so does
  NetworkManager's `settings.modify.system` (it can set the host name
  and address);
- PackageKit's `upgrade-system` and `system-update`, and aptdaemon's
  `upgrade-packages`, **only while they can neither install
  nor downgrade a package** (the lead's condition): a release that maps
  installs or local files to them takes them off the list, which §13's
  stock test catches. On Fedora too: they update what is installed from
  the configured repositories (chosen);
- NetworkManager's `settings.modify.system` (Fedora, `wheel`), under the
  condition above; ModemManager's `Device.Control` where a stock
  distribution grants it (measured, §13);
- Flatpak's `app-install`, `runtime-install`, `app-uninstall` and
  `runtime-uninstall` (a system install runs apps as the user, with no
  setuid; the lead's calls, GC #16374 and #16382). A system install's
  `apply_extra` step runs as root, but inside bubblewrap with every
  capability dropped, `/usr` and `/app` read-only, only the app's own
  `/app/extra` writable, no `/proc` and no bus (measured in flatpak
  1.14.6's `flatpak-dir.c`): root confined to the app's folder, not root
  on the computer;
- Fedora's `org.fedoraproject.thirdparty.opt-out` with its helper
  `/usr/lib/fedora-third-party/fedora-third-party-opt-out`, and the
  fixed helpers GNOME's settings daemon (48 and earlier, as on Ubuntu
  24.04 and Debian 12 and 13) runs through `exec.path` for the backlight
  and Wacom tablets (`/usr/libexec/gsd-backlight-helper`,
  `/usr/libexec/gsd-wacom-oled-helper` and
  `/usr/libexec/gsd-wacom-led-helper`), and mutter's `/usr/libexec/mutter-backlight-helper`
  (`/usr/lib/mutter-backlight-helper` on Arch, GC #16724), their
  successor in GNOME 49 and later (GC #16598): fixed programs, not
  chosen by the member. Another desktop's helper not on the list
  refuses, with the program named;
- update-notifier's `com.ubuntu.update-notifier.pkexec.package-system-locked`
  (Ubuntu, `yes` for active and inactive sessions): its helper
  `/usr/lib/update-notifier/package-system-locked` is a fixed script
  that only runs `fuser` on apt's lock files. It is allowed because the
  package check pins the script's digest, so a changed script is "could
  not check", as for every fixed helper (GC #16589);
- gvfs's `org.gtk.vfs.file-operations-helper` (gvfs-backends' rule for
  `sudo`, `admin` and `wheel`, active and local), whose program
  `/usr/libexec/gvfsd-admin` (`/usr/lib/gvfsd-admin` on Arch, GC
  #16724) runs as root, **only while**
  `org.gtk.vfs.file-operations`, which `gvfsd-admin` checks for each
  caller and each operation, asks for an administrator of the same
  subject (a challenge where its default for that kind is `auth_admin`
  or `auth_admin_keep`; polkitd's answer doesn't say whose password a
  challenge wants, so a rule returning `AUTH_SELF` can't be told from
  it), and every other subject asked is asked the same way or refused
  outright (a grant, an error or a challenge under another default
  breaks it); otherwise it refuses. `file-operations`' `auth_admin_keep` is reported as a caching
  window, as polkit's is (GC #16589);
- GNOME 50's (Ubuntu 26.04, Fedora 44; GC #16598): libmalcontent's
  `com.endlessm.ParentalControls.AppFilter.ReadAny`,
  `com.endlessm.ParentalControls.SessionLimits.ReadAny` and
  `org.freedesktop.Malcontent.WebFilter.ReadAny`, which read any
  account's parental controls (read-only, never root); and
  `org.gnome.controlcenter.set-keyboard` with its helper
  `/usr/libexec/gnome-control-center-set-debian-keyboard`, a script
  that takes arguments limited to `[a-zA-Z0-9,_:-]`, rewrites only the
  XKB lines of `/etc/default/keyboard` and runs `dpkg-reconfigure
  keyboard-configuration`: the effect of the allowlisted
  `locale1.set-keyboard`, which `org.gnome.controlcenter.set-keyboard`
  implies. The helper is
  allowed by its path, as the other fixed helpers are;
- gnome-software's `org.gnome.software.dkms-test` and `akmods-test`
  (Fedora, `yes` for an active session), **by action id** with their
  own helper `/usr/libexec/gnome-software-dkms-helper` and their
  recorded `exec.argv1` (`--test-dkms`, `--test-akmods`), which only run
  `mokutil --test-key` on a fixed key file; the same helper's
  `--enroll-*` actions (`mokutil --import`) keep refusing, and so does
  either id with another program or mode (GC #16601).

**Fedora's package grant and Ubuntu's printer grant count** (owner a,
GC #16331, B, and #16381). Stock Ubuntu desktops grant `sudo` and
`lpadmin` every cups-pk-helper action without a password, the four that
can add a printer from a file among them (see the allowlist), so a stock Ubuntu desktop member is refused until it
asks for the password, by the same rules file. On Fedora: stock Fedora
gives `wheel` PackageKit's `package-install` and `package-remove`
(beside the updates above) without a password, and a trusted local
RPM file maps to `package-install`, so code running as the member could
install any Fedora-signed package, an old build with a known hole
included, whose scriptlets run as root. Fedora's `dnf5daemon-server-polkit`
gives `wheel` the same through dnf5daemon:
`org.rpm.dnf.v0.rpm.execute_trusted_transaction` installs or removes
signed packages, and `org.rpm.dnf.v0.rpm.Repo.confirm_key` trusts a
repository's signing key (measured on Fedora 44; within the same
decision, the lead's call GC #16601). So a Fedora desktop member is
refused until those actions ask for the password. Stock Fedora also
grants `wheel` FirewallD's actions; `all`, `config`, `direct` and
`policies` refuse. Measured on Fedora 44, whose
`org.fedoraproject.FirewallD1.policy` links to one of two choice files:
in both, those four default to `auth_admin_keep`; in the desktop
variant (a Workstation's) `info`, `config.info`, `direct.info` and
`policies.info` are `yes`, in the server variant (the cloud image's)
only `info` is. The four `.info` actions are reported exceptions,
accepted with either default, and the rules file skips them, so the
firewall's status stays readable (the lead's calls, GC #16382 and
#16397). `install` names the one rules file
that makes all of them ask, `/etc/polkit-1/rules.d/40-vettid-agent.rules`,
written by the elevated `vettid-agent rules-file --write` (§2: root,
mode 0644, through the same folder checks as the configuration, as
`/etc/polkit-1/rules.d` is `root:polkitd 0750`, measured on Ubuntu 24.04
and 26.04 and Fedora 44: root-owned with no group or other write, so
the checks pass; a folder owned by polkit's own account instead makes
`--write` stop and print the file and its path for an administrator to
place; chosen), or printed by
`rules-file` for an administrator to read first
(it returns `polkit.Result.AUTH_ADMIN`, so it adds no kept-password
window where stock had none (the lead's call, GC #16676), for
PackageKit's `package-install` and `package-remove`, dnf5daemon's two, FirewallD's `all`, `config`, `direct` and `policies`, and
cups-pk-helper's four actions that can add a printer from a file and
`server-settings`, PackageKit's `trigger-offline-update` and
`trigger-offline-upgrade`, and systemd's four `sysupdate1.cancel-*`
(systemd 261 and later, Arch today), and sorts
before Fedora's own files, so it decides first), and the README gives
it; the member runs `install` again afterwards (the lead's call within
B, GC #16374). **The file applies to the VettID member only** (the
owner's a, GC #16962): it holds a list of members, one entry per
pairing, and its rule returns nothing (polkit's defaults apply) for a
subject whose user (`subject.user`, from its uid) isn't listed. The
member is matched by user name, not by its `vettid-m-<h>` group: a
group can be missing from a process (one started before `install`, or
a rootless container's, which may hold fewer groups, §11.4), while a
process can't shed its uid. Every subject the checker asks about runs
as the member (the session processes, the unit of the member's service
manager, and the no-session subject, a system service started as the
member), so each is covered. It also applies to a subject whose user
is only digits, a uid with no account (a process the member runs under
a subordinate uid in a rootless container), so the member's own
programs can't reach the stock grants that way: no real account gets a
grant from it, and an account named only with digits, or a name polkitd
can't resolve at that moment, gets the member's prompts. The list and the rule are inside one function, so no other rules
file can change the list. **How it is written** (chosen):
`rules-file --write` takes the pairing's lock and a separate, stable
lock file outside `rules.d` (`/etc/vettid-agent/rules-file.lock`, root,
0600; a lock on the rules file itself wouldn't survive the `rename`),
then reads the rules file by its path, and refuses, printing it for an administrator,
when it isn't exactly in the tool's own format (any edit or another
tool's file); it then writes the pairing's entry, the member's name as
`getpwuid` gives it for the member's uid, refused unless it matches
`[A-Za-z0-9._][A-Za-z0-9._-]*`, encoded as a JSON string (so a quote,
a backslash, a control character or U+2028/2029 could never end the
string), with the pairing's name beside it. A rewrite replaces that
pairing's old entry; two pairings for one member keep two entries, and
forgetting one keeps the other. The file is replaced atomically: a
temporary file in the same folder whose name doesn't end in `.rules`
(polkitd loads any `*.rules` there), written and `fsync`ed, then
`rename`d over it; a leftover temporary file is removed at the next
write. `forget`, under the same locks, removes its pairing's entry,
and the file itself once no entry is left, so no file with an empty
list is ever left; uninstall removes its pairing's entry as `forget`
does. A file that is missing, or
doesn't list this pairing's member, changes nothing for it: polkitd
then answers by the stock grants, which refuse, so it never passes in
their place. For the member its 19 actions ask each time, where stock
kept the password for a few minutes (or, for the cancels and the
offline triggers, asked none where stock grants them); every other
account on the computer keeps the stock behavior. Fedora Silverblue and
Kinoite grant rpm-ostree's actions instead; no rules file is offered
for them, and the refusal names the action (chosen; §13 measures
them).

**A kept authorization** (an answer `is_authorized` true carrying a
`polkit.temporary_authorization_id`: the member typed the password in a
polkit dialog a moment ago) is reported as a caching window, not
counted; a session subject can return one (measured on Fedora 44, in
"One polkit question for each kind of subject" above; the other
distributions, §13). **The exception** (0.1.25; chosen; not in the
spec; built in vettid/vettid-agent#234):
polkitd looks in its store of kept authorizations before it follows
`org.freedesktop.policykit.imply`, so a kept authorization can hide the
plain yes that another grant implies for the same action. Where the
answer, judged as a plain yes, would refuse the member and no implied
grant would lift it (an action that refuses whatever its defaults, the
`ExecPathIf` helpers among them, or an allowlisted action whose
condition isn't met), the actions that imply it are looked at, one
level, as polkitd follows an implication, in this order:
- one granted to the same subject, of the same kind, with no temporary
  id, decides: the kept one is judged as that yes (so refused, then
  through the gate as any refusal);
- failing that, one not asked of that subject and kind, or answered
  with an error: it can't be told, and the kept one is "could not check
  polkit";
- otherwise (each refused, or itself only kept): the kept one stays
  reported.

A kept authorization whose plain yes is reported (recorded `yes`,
allowlisted) or refused only as an administrator's default that an
implied grant may lift is left as it is. **A limit, on the side of
refusing:** where A implies B and B implies C, A is granted, B is
granted only through A and C is kept, C is refused as implied by B,
though polkitd follows one level only; the result is an administrator,
never a clear, and it ends with the kept authorization, where that
subject's own answers are judged. (0.1.26) By kind, when the subject
that holds C isn't its kind's representative, it has the
representative's answer for C, and the result is clear, which is
polkitd's answer; asking every subject, it is an administrator. So
the result depends on the order of the subjects (point 6 of "One
polkit question for each kind of subject"). With one
question for each kind of subject, every subject must end up with the
impliers' answers, its own or its kind's, or the kept one is never
judged clear.

**A limit, said plainly:** a rule that decides on an action's details (a
unit's name, a program's path) is asked without them, so a grant for
some details only can't be seen (§11.6).

### 11.5 The checker inside the run helper

The run helper runs no program as root for a run (§6). For these checks
it does exactly this, and nothing the connector names. **Since 0.1.6
(GC #29458) the helper never uses the system bus**: polkitd and logind
are asked by the checker oneshot, which writes a root-only result the
helper reads only if it was made for that run's own request and waits
for it (§11.4, "Who asks"; its time is in the checker's design note, §4);
the items below that name polkitd,
logind or the oneshot's start are the checker oneshot's (the held-groups
scan stays the helper's too):
- it runs each `sudo` of §11.2 and `cvtsudoers`, after §6's folder
  checks on their paths (`install` and the elevated `status` also run
  §11.4's package check, which reads dpkg's, rpm's or pacman's records
  (`rpm -qf` and `rpm -q --qf`, `pacman -Qqo` and the `mtree` read), with the owner lookups of polkitd and of each
  allowed helper and `pacman-conf DBPath`; the helper doesn't);
- it reads `/etc/passwd`, `/etc/shadow`, `/etc/sudo.conf`,
  `/etc/doas.conf` (and `/usr/local/etc/doas.conf`), the PAM files of
  §11.1, `/etc/security/console.apps/`, the group database, and the
  owners and modes of `/usr/local`'s folders and of every input it
  reads; for §11.4's groups, each thread's `/proc/<pid>/task/<tid>/status`,
  each thread's `stat`, `comm`, `uid_map` and `gid_map`, and the
  process's `cgroup` for the probe skip, `/etc/subgid` for the member's ranges
  (checked against the local `/etc/group`) and its digest, and
  `nsswitch.conf` for its digest (`install`, the elevated `status` and the policy-check oneshot
  also run `getent group` for the subgid scan, by its fixed path
  `/usr/bin/getent` after §6's folder checks on that path, as for
  `sudo`; the helper doesn't);
- it scans `/proc` for §11.4's groups, which must show the host's PID
  namespace: the helper's unit, the policy-check oneshot's and the checker
  oneshot's have no `PrivatePIDs=`, no private PID namespace, no
  `ProtectProc=` or `ProcSubset=` that hides processes and no
  `PrivateUsers=` (§13 checks the units), and the scan never runs on the
  probe thread below; the checker oneshot makes the same scan for its own
  answers;
- the checker oneshot asks polkitd and logind over the system bus, and
  starts §11.4's no-session subject, its own waiting child, and has the
  member's service manager start the waiting unit of the manager
  subject through the hop (§11.4 "C7h"; the policy-check oneshot,
  `install` and the elevated `status` do not ask that subject).
  **The helper does neither**;
- it requests a check at each run start and proxy opening, and waits for
  the result made for that request (§11.4, "Who asks"; the owner's
  decision, GC #29775; the time is in the checker's design note, §4). It does not start either oneshot over
  the bus (no `StartUnit`);
- **the access probes** for §11.1's root services run on a locked
  operating-system thread of the helper that sets its supplementary
  groups, file-system gid and file-system uid to the member's by raw
  system calls (`setgroups`, `setfsgid`, `setfsuid`, per thread), makes
  the probes, and is then discarded with its thread, never returned to
  the runtime (so no Go code runs in a forked child of the threaded
  helper; the lead's call, GC #16374). File and socket access is then
  judged as the member's; §13 checks that the thread can't open a
  root-only file. A probe only connects, with a non-blocking connect and
  a time limit (a stalled thread can't be killed as a child could), and
  closes; it sends nothing to the service it reaches. A denial is
  compared with the file's owner, mode and access list: one these would
  allow the member (an SELinux or AppArmor denial of the helper's own
  domain) is "could not check", never a "no". (The connect
  permission is judged with the member's file-system ids, but the
  daemon would see the thread's effective uid 0 in `SO_PEERCRED`: so a
  daemon that judges by peer credentials is judged here by the socket
  file's access alone.)
- **polkit's no-session subject** is the vettid-agent program (the same
  file as the helper's), started by the checker oneshot, so polkitd
  judges it with `allow_any`, §11.4, as the member (all its ids, no capabilities, `no_new_privs`, every
  inherited descriptor closed) in a mode that only waits, and exits when
  told or after the bound; its pid and start time are the subject. A
  member that kills it gives "not checked". **A member that controls it
  can change what polkit answers about that pid** (0.1.7 said it
  cannot, which was wrong): it can ask its own service manager to move
  the process into a cgroup of the member's user manager, and polkitd
  then no longer finds the pid in no session: if the member has a
  session, it judges the pid by that display session (§11.4). So the
  checker confirms, when the child says it is ready and again after the
  questions, that the child's cgroup path is the checker's own, and
  discards that child's answers (`checker:nosession`) if it is not; an
  admin answer from another subject still decides the pass. That
  compares the path only and doesn't prove which session polkit sees;
  it is two checks at the ends, not confinement (the details are in the
  checker's design note, §6).

A probe or subject that dies, stalls past its share of the bound or
answers otherwise is "not checked".

What this needs from the helper's unit (the capabilities `sudo -l` uses
as root; **not the system bus, which the unit hides**, §6) is measured in
the helper PR and added there by exactly what is needed, said in that PR
(§13), and by the checker's design note for anything the request needs
(§11.4, "Who asks"). What the checker oneshot's unit needs (the bus, and
the narrowest sandbox that lets it ask polkitd and logind, which still
leaves the host's `/proc` whole) is said in that note. Until the holds lift (§11.4, "Who asks"), the
helper refuses every run; the root tests use a stand-in result that no
release build carries (vettid-agent#126, merged as 7dbf346).

**The elevated commands drop the member's sudo ticket.** `pair`,
`forget`, `rules-file --write` and the elevated `status` make the member
type the `sudo`
password, which opens sudo's caching window for that terminal. They
remove the invoking member's time stamp when they start and again before
they exit, as a best effort (chosen). Which file is removed depends on
the `sudo` (0.1.6; sudo's NEWS for 1.9.15; a finding on
vettid/vettid-agent#126). Since sudo 1.9.15 its time stamp file is named
by the user's uid, `/run/sudo/ts/<uid>`; an older `sudo` named it by the
user name, `/run/sudo/ts/<name>`; sudo-rs names it by the uid in
`/run/sudo-rs/ts/<uid>`. The earlier text removed the name's file only,
which removes nothing where `sudo` is 1.9.15 or later (Ubuntu 24.04,
Fedora; Ubuntu 26.04 ships sudo-rs by default, which names it by uid
too). So:
- the uid's file is removed always, in both folders, whatever the name
  lookup says: the uid is `SUDO_UID`, and the file goes even when the
  name can't be looked up;
- the name's file (older `sudo`, `/run/sudo/ts` only) is removed only when
  the name comes from `getpwuid(SUDO_UID)`, never from `$SUDO_USER`, is
  one a file can have (no `/`, not `.` or `..`) and isn't all digits (a
  name made of digits could be another account's uid, whose file this
  would remove). A digits-only name on a `sudo` older than 1.9.15 thus
  keeps its name file: a best-effort gap.

Each file is removed with `unlinkat` in an opened folder
(`O_NOFOLLOW`; the folder must be root's), without following links; a
folder that isn't there means no time stamps. (A `timestampdir` other
than the default is already counted, §11.1.) The README says to run them in a
terminal where no agent runs.

### 11.6 What it doesn't protect against, said plainly

- **A caught password.** Code running as the member can put a `sudo` of
  its own in the member's shell configuration (also earlier: a program
  that ran before can have changed the shell's start-up files), show a
  polkit dialog of its own, or read the keystrokes where the session
  allows it (an X11 session; `ptrace` of the member's shell where
  `ptrace_scope` is 0, as Fedora sets it). It then catches the password the
  next time the member types it. That needs the member to act, and no
  check here can see it.
- **The caching windows.** For as long as `sudo` doesn't ask again
  (15 minutes per terminal on Ubuntu and Debian, 5 on Fedora), polkit
  keeps a grant, or a `console.apps` program's `pam_timestamp` holds
  (Fedora's `userhelper`), root is a command away without a prompt in
  that terminal or session. These are reported (§11.1), not detected.
- **A grant made between checks.** A member who adds a `NOPASSWD` rule
  (typing the password once to do it) is not seen until the next run
  start, proxy opening or elevated `status`; until then the service
  applies the last result. A grant in polkit's rules or actions is
  different: for the checker's answers (the member's sessions, the
  no-session subject and, while the member's manager runs, the
  service-manager subject), the next run start's own check asks polkitd
  under the policy it has then loaded (§11.4, "Who asks"), so the grant
  is seen at that run. Asking polkit in the helper itself at
  each run start was an earlier design (0.1.5's text) that was never
  built.
- **A rule that grants on a group's absence** (`!subject.isInGroup(...)`)
  can't be covered by a scan of held groups: a process that holds fewer
  groups than the database gives would get it from its real calls on
  the bus. The exact comparison of §11.4 refuses that state for
  processes in the first user namespace, except (0.1.10) under the subset
  rule, which accepts it only when the scan of polkit's rules finds no
  such rule, and whose proof covers polkit's rules only (§11.4); a rootless container's process
  holding fewer (or subgids in place of real groups, §11.4), and
  `(sd-pam)` driven by `ptrace`, are accepted or unseen; and it can't
  see a process started later.
- **Subordinate ids from an nsswitch `subid:` source** (sss, FreeIPA)
  aren't read (so a rootless container mapped through one isn't
  accepted by §11.4's subgid rule, and gives "could not check"); only
  `/etc/subgid` ranges are compared with the group
  database (§11.4).
- **A group membership from a source other than `/etc/group`**
  (0.1.14): §11.4's "Group sources" refuses every source that could add
  one, and the helper compares their files at each run start. What
  remains is a record or a configuration that appears after a run
  start's compare: a process started later in that run could hold the
  group it gives until the next run start or pass, which then refuses.
- **An `/etc/subgid` line under an alias known only to a network
  source** (another account name with the member's uid that
  `/etc/passwd` doesn't list) isn't seen as the member's: its range
  isn't accepted, so a container mapped through it is "could not check
  polkit". Nothing from it can pass, since only gids in ranges the
  checker sees are accepted.
- **Other ways to stall updates stay allowed.** The rules file makes
  the update cancels ask (GC #16894, #16914), but the ordinary desktop
  controls that can also keep an update from running are allowed, since
  a person at the machine needs them: turning the network off and on
  (NetworkManager's `network-control` and `enable-disable-network`),
  reboot, power-off, suspend and hibernate, the `inhibit-block-*`
  actions, the allowlisted clock and timezone actions,
  `settings.modify.system`, and Fedora's
  third-party opt-out. Code running as the member can use them to delay
  updates, not to install anything.
- **A read-only disk** (0.1.14): when nothing can be written the pass
  removes `last-pass` or an `admin.json` it can't replace (§11.4), but
  if the disk is read-only, so that even removing fails, an old clear
  can stand for what the run-start comparison doesn't cover (the
  package records, netgroups) for as long
  as the disk stays read-only. What it covers still refuses at the
  next run start.
- **Processes running as the member's subordinate uids** (a rootless
  container's other users) aren't the member's by uid, so the scan
  doesn't see them. Measured with `pkcheck --process` on one action, for
  a rootless container's process the member started as a subordinate
  uid (`podman run --user 1000:1000` with the system bus socket
  mounted; the process holds only its own subordinate gid, its cgroup
  inside the member's service manager, and logind gives it no
  session): on Fedora 44 (polkit 127), `trigger-offline-update` was
  refused outright without the rules file; on Arch (polkit 128),
  `sysupdate1.cancel-update` was **granted** without the file and with a
  file that named the member only, judged by the member's active
  display session (GC #16976). With the file covering a uid with no
  account, both ask for an administrator. A bus caller that keeps the
  member's groups wasn't measured (§13).
  A rule of the administrator's that grants on "not this user" or "not
  in this group" still reaches it. The same family of limit, by uid.
- **What the checks can't see:** a polkit rule that grants an action
  for some details only (§11.4), or, from polkit 124,
  `subject.system_unit` or `subject.no_new_privileges`
  (the unit's `NoNewPrivileges` property), for a process of the
  member's unlike the subjects asked (the helper's child runs in the
  helper's unit, with `NoNewPrivileges`); on polkit 122 and 123, where
  subjects go by pid, rules on `system_unit` and `no_new_privileges`
  decide unseen for every subject (0.1.14: in a rules file, only the
  grant form of `system_unit` passes the scan, which a missing field
  can only take away, and `no_new_privileges` never does, §11.4,
  "Rules that reach the process": polkit leaves both out for a caller
  that passes only a pid, so a rule on them may only take a grant
  away; the group question is unchanged). A rule in the passing form
  gives its YES to a process inside the named service, which the answer
  for the no-session subject doesn't show: that is the limit stated here
  for `system_unit`, and a missing field can only take a grant away;
  host-scoped sudo rules held
  in LDAP or sssd, seen for this host only (the host-name grants then
  refuse,
  §11.4, but a rule given by IP address can still be made to apply: a
  member granted NetworkManager's `settings.modify.own`, the default for
  an active session, can bring up a connection of its own with a static
  address); sssd answering `sudo` from a stale
  cache; an inactive session's polkit result changing when the member
  switches to it, and the other direction: a rule that answers yes
  only for an inactive or non-local session, whose result changes
  when the member leaves an active local session or reaches it from
  elsewhere (no stock file does this); a rule that reaches the process
  is refused (§11.4,
  "Rules that reach the process"), but four things are not seen until
  polkitd reloads or restarts (the globals: until it restarts): a
  linked rules file's target edited in place, a `rules.d` folder
  replaced by another or made after polkitd's start, a reload slower
  than the 2-second fallback, and globals that a removed or edited file
  left in its engine; and a
  `polkit.spawn` that fails or is slow reads as no grant (polkit's own
  handling).
- **Routes no check covers:** root's `authorized_keys` holding a key the
  member has (`ssh root@localhost`); setuid programs and programs with
  file capabilities; files run by root that the member can write
  (cron, units, a writable folder in root's `PATH`) other than the
  checks' own inputs; a root service reachable from the member's session
  other than those of §11.1, and bugs in any of them; an allowlisted
  polkit grant whose release changes what it does before the list does.

The README says the same, under "Running programs on Linux"
(AGENT-PLAN §11, "README, sudo password", Linux).

### 11.7 What it costs, and what is built

A member whose `sudo` asks for its password uses runs and proxies once
the stock grants that skip the password are made to ask for the member,
by the rules file of §11.4 (every other account keeps the stock
behavior, GC #16962), which every stock desktop of §13 now needs (GC #16894,
#16914): the first user on a stock Debian desktop, once it makes
PackageKit's offline update trigger ask; on a stock Ubuntu desktop (in
`sudo` and `adm`), once it makes cups-pk-helper's printer-from-a-file
actions and `server-settings` and the offline triggers ask (Debian has
no printer grant: `policykit-desktop-privileges` is Ubuntu's); a stock
Fedora desktop's first user (`wheel`), once it makes the package
installs, the offline triggers and the firewall ask (owner a, GC #16331
and #16381); and Arch's first user, once it makes systemd's update
cancels ask. Refused are the accounts
that can become root silently, or read or type the keystrokes, the
password hashes or the kernel's memory: uid 0, an empty password, a
`NOPASSWD` or `!authenticate` rule for any host, a `doas` `nopass` rule,
an authentication stack that skips the password, a polkit grant of an
administrator's action, a root service the member can command, and the
refusing groups, Docker's included. Ubuntu Server's first user is in
`lxd`, so it is refused there. Those members need a separate standard
account for the agent's work, as Windows administrators do.

The channel's code (vettid/vettid-agent#55) checks the groups; the
change to its list is card #16224's (vettid/vettid-agent#61). Until it
merges, the merged code still refuses a member in `sudo`.

## 12. What this note chooses

**Three choices depart from the plan's text, and the owner accepted
each:**
- slot cleanup **checks** for cron and `at` jobs, a linger file and a
  user manager, and keeps the slot out of use if one is found, where
  A5.6 says they "are removed" (§9 step 5; owner a, GC #15969);
- `USER` and `LOGNAME` are the runner's name, where AGENT-PLAN §4.9
  copies them from the connector's environment (§7; owner a, GC
  #15969);
- `HOME` is the run's own `home/`, where §4.9's minimal set copies it
  (§7; owner a, GC #15978).

A3.10d's set of reasons for a dropped output also needs a new one,
`type`, for a FIFO, a socket or a device (§7); that is A3.10d's to add.

The rest are "(chosen; not in the spec)" until the review and the
owner's go:

1. Linux 5.14, cgroup v2 and systemd 252 as the minimum, checked by
   version; local accounts only; `dpkg`, `rpm` or `pacman` as the
   package manager, with no mode without §11.4's package check (§1).
2. The member group `vettid-m-<h>`; the configuration's path, owner
   and mode; the lock; the run root `/var/lib/vettid-agent-run/<n>/` as
   a tmpfs of the helper's; the helper's socket and unit names; the
   accounts kept apart (§2).
3. `cron.deny` and `at.deny` for the pairing's accounts, as a backstop
   (§2, §9).
4. The service's hardening options; the failed-start recovery through
   `reset-failed` (§4).

   **Added in 0.1.6 (all chosen; not in the spec):**
   - the helper's start and trigger limits of thirty in sixty, and the
     recovery (after a trigger-limit hit, a wait of the 60 seconds, then
     `reset-failed` on the socket and the service and a socket restart;
     after a service start-limit hit, those at once, §6);
   - `ReadOnlyPaths=-/run/lock` and `InaccessiblePaths=-/run/dbus`, the
     empty tmpfs over `/run/systemd` with its single binds (0.1.15, §2,
     §6), and the code PR hiding, by interface, every Varlink socket a
     runner can reach under `/run/systemd` that serves any interface outside
     `io.systemd`, `io.systemd.service`, `org.varlink.service`,
     `io.systemd.UserDatabase` and `io.systemd.Resolve` (§6);
   - the per-element `openat` walk with its `st_dev` limit (§7);
   - the `/proc` scan with pidfd kills in place of `kill(-1)` (§9 step 2);
   - the checker oneshot's principles: no bus in the helper, a fresh
     check requested at each run start and proxy opening, the run
     waiting for the result made for that request (the wait is the
     owner's, GC #29775, its time in the checker's design note §4; the
     per-run request is chosen), the
     result used only if made for that request, this member and this
     boot, under a policy polkitd has loaded, and refused as "not
     checked" on a timeout; no run refused for being first; its design
     owed in a note of its own (§11.4);
   - the held-groups scan staying in the helper (§11.4);
   - the connector's group rule (§2) and the single configuration file
     with no `<n>.run.json` (§2);
   - the timed-out run's outputs not copied back (§7);
   - uninstall's order, its overwrite of the credential on any failed
     seal, its reporting of the actual key outcome, and its leaving a
     state folder it can't remove, with the connector's account and
     group (§13). Only the stop on a failed `state-wipe` is the owner's
     a (GC #29750: "stop, remove nothing, say why (the key is already
     replaced)"); the sweeper before it, and removing `data-key.cred` on
     a failed seal, are the lead's exceptions.
5. For the key (§5):
   - the protector name `systemd-cred`, with no `wrapped_key`;
   - `host+tpm2` rather than `tpm2` alone; no PCRs and no signed-PCR
     public key;
   - the placeholder credential at `install` and `forget`, replaced by
     `.new` and a rename, and the old key's bytes overwritten as a best
     effort;
   - the elevated commands working without the service, under a lock;
   - the state file touched only as the connector's account;
   - the order of `pair`'s and `forget`'s steps, stopping the socket
     too, and the restart rather than a start;
   - reading `has-tpm2`'s lines, and a trial seal for `+driver
     -firmware`; the way out when the TPM is gone or fails to seal;
   - (0.1.27) on systemd 252 and 253, a missing `libraries` line as
     unknown, a trial seal for any sign of a TPM, and its text (NEW
     text); the trial seal with the TPM alone, after the confirmation;
   - rotation only as `pair --restart` in v1;
   - the text for a key that can't be unsealed (NEW text).
6. For the helper (§6):
   - one helper per pairing, started on demand and exiting when idle;
   - the rule that its unit's options are chosen for runs;
   - its capability set and its sandbox options (with `PrivateIPC`, a
     private `/dev/shm`, `PrivateDevices`, a system-call filter failing
     with `EPERM`, `LimitCORE=1`, `noswap` where the kernel has it), a
     session keyring per run, the `core_pattern` check (apport refused,
     owner a, GC #15995) and the crash-report sweep as a backstop,
     `InaccessiblePaths=` for a home outside `/home`;
   - no `RestrictNamespaces=`, for `clone3`'s sake;
   - the per-run limits;
   - the `share` card's unit change for shared folders;
   - one connection at a time;
   - its start order (kill, then clean).
7. For the protocol (§7):
   - the frames and messages, `run` on every one, and `go` naming the
     folder it approves;
   - `F_SEAL_EXEC` required on Linux 6.3 and later, with the plan's
     matching change;
   - the checks on `start`, including the refusal of a `cwd` under
     `/tmp`, `/var/tmp` or `/dev/shm`;
   - the 64 KiB cap on a secret file;
   - the run folder's name; `in/` and its files owned by root;
   - all file work from parents opened beneath a held descriptor by the
     per-element `openat` walk of §7 (0.1.6), owners and modes set through descriptors, and names of
     one element of at most 255 bytes;
   - outputs opened without blocking and copied into sealed memory
     files, after a check that the run's folders weren't opened up.
8. The launcher's thread lock and `no_new_privs` check, its `O_PATH`
   walk with the `X_OK` check, `faccessat2` without fallback, the
   cgroup placement check, the home check, and the descriptor numbers
   (§8).
9. The 10 s wait for an empty cgroup; the `/proc` scan and its 5 rounds;
   the sweeper and its 30 s; the retry of a slot out of use (§9).
10. No configuration read by the stub on Linux; the "log in again" step
    after `install` (§10).
11. In §11: the refusing groups beyond the owner's (`mock`, `kmem`,
    `empower`, `snap_microk8s`, `uinput`, `src`, and `staff` decided by
    `/usr/local`); another uid-0 account and other empty passwords; a
    `NOPASSWD` rule for any host (read with `cvtsudoers`); a
    `timestamp_timeout` above a day counted, the lower ones reported;
    `doas`'s `nopass` counted; a policy plugin other than
    `sudoers_policy`; root services the member can command and inputs it
    can change; the PAM walk's three classes and `console.apps`;
    `sudo -V` and `sudo -ll -U` with a fixed environment and limits,
    `Defaults` and `Options` judged against one known list; polkit asked
    through `CheckAuthorization` for each session and a no-session
    child, over the actions polkit lists, the inverted rule's allowlist
    (owner a-a, GC #16331, with the lead's two conditions, #16332) and
    the always-refusing actions, and the rules file (19 actions,
    for the listed VettID members only; GC #16894, #16914 and the
    owner's #16962); the three
    results (`admin`, `clear`, `not_checked`) and their use; the checks
    at `install`, every run start, every proxy opening (`check`) and by
    the elevated `status` (`admin.json`); the elevated commands dropping
    the member's sudo time stamp; the release gate; each process's held
    groups compared with the database's (outside the first user
    namespace, fewer accepted, GC #16712, and gids in the member's own
    subgid ranges, GC #16829), the first user namespace read from its
    id maps, and the subgid scan (`getent` in batches, two
    minutes in all, only in `install`, the elevated `status` and the
    oneshot, kept by the digests of `/etc/subgid` and `nsswitch.conf`).
    (0.1.10) And, as built in vettid/vettid-agent#158, #159 and #160:
    each thread in scope when any of its four uids is the member's; a
    root-uid thread passing with exactly the member's or root's set
    (`sudo`, `su -` to root, `pkexec` pass, a paused `newgrp` holding a
    removed group refuses, `su - <another account>` refuses); a strict
    subset accepted for a non-root thread in the first namespace only
    under a `None` rules scan, and refused under `Found` or `Undecided`;
    a rules change between the digest readings asked again; the helper's
    own scan exact, exempting `(sd-pam)` only by the manager the clear
    result names, refusing it when none is named, skipping only its own
    probe thread's exact shape, and giving `checker:budget` for a clean
    scan past its deadline.
    (Any `NOPASSWD` rule
    whatever its command, the negative timeout and the three check
    points are the lead's calls, GC #16219; `adm` and `systemd-journal`
    reported and `input` refusing are the owner's a, GC #16258; `video`
    reported and `lpadmin` unlisted are the lead's calls, GC #16260.)

## 13. The tests (A5.6's list, on Linux)

The code PRs carry these. They run in a Linux VM and on the ubuntu CI
runner under `sudo`, with throwaway users and units removed in cleanup.

- **Owed by the code PRs: the final units measured as written**, with
  every option above: the cgroup made, placed and killed under
  `ProtectKernelTunables=yes`; `/dev/shm` and `/dev/mqueue` private;
  the run root's tmpfs writable under `ProtectSystem=strict`; `clone3`
  and `CLONE_INTO_CGROUP` working under the system-call filter.
- **The channel** (vettid/vettid-agent#55, merged; the group list
  changed by card #16224):
  - another user is refused;
  - root gets `status`, `pair` and `forget` but no tool;
  - the member's normal process can't `pair` or `forget`;
  - a member in a refusing group gets `member_is_admin`, and a member
    in `sudo`, `wheel`, `admin`, `adm` or `systemd-journal` and nothing
    else gets its tools;
  - the stub refuses a link, a socket of another owner, a server of
    another uid, and a folder above the socket that another user can
    change.
- **The helper:**
  - it starts a program only as a runner uid and never as root;
  - it refuses a caller that isn't the connector and a second
    connection;
  - it refuses an unsealed or non-ELF program, a descriptor more or
    fewer than listed, a `run` that isn't 32 hexadecimal digits or
    whose folder exists, a slot other than 1 or 2, and a `cwd` under
    `/tmp`;
  - a run inherits only its standard streams, and runs with
    `no_new_privs`;
  - a run can resolve a name (DNS) and open a TCP connection;
  - a run's cgroup is the one the helper made for it before the go,
    and its `pids.max` and `memory.max` hold;
  - a crashed run leaves no core dump, no apport report and no journal
    entry with its environment, with apport and with systemd-coredump;
  - `install` and the helper refuse apport and an unknown handler, and
    accept systemd-coredump and a file pattern (owner a, GC #15995);
  - a run that lowers its own core limit to 0 and then crashes leaves no
    core and no journal entry with its environment under
    systemd-coredump or a file pattern (to be measured on Fedora in the
    code PR), and a report the backstop finds keeps the slot out of use;
  - a `core_pattern` socket handler (`@`, `@@`) is refused;
  - the helper's tmpfs with and without `noswap`, and the helper's
    refusal to start under a kernel older than its unit, with the
    elevated `status`'s text;
  - two slots at once: a `refuse` for one and a `go` for the other
    start only the other, and a `go` whose `final` doesn't match, or
    that names the other slot's run, starts nothing;
  - a run can write only in its folder, the helper's `/tmp` and
    `/var/tmp`, `/dev/shm` and `/dev/mqueue`.
- **A run's end:**
  - a daemon forked by one run (`setsid nohup`) is gone before the next
    run starts;
  - so are a file it leaves in `/tmp`, `/var/tmp` or `/dev/shm`, a SysV
    segment (also one it gave to another uid), a POSIX message queue,
    and a key in its user keyring;
  - a key one run puts in its session keyring (`@s`) is not found by
    the next run of either slot;
  - a FIFO left in `/tmp` doesn't block the cleanup;
  - an attempt to make a cron job, an `at` job or a systemd user timer
    fails;
  - a cleanup that can't be confirmed keeps the slot out of use, with
    `status` saying so.
- **`cwd`:** a link in the path is refused; a last folder the runner
  can't search is refused before the go; the final path is the
  descriptor's; a writable folder is reported as writable.
- **Files in and out:** a link, a FIFO, a file of another owner or with
  two links, and a name not asked for are dropped with their reasons,
  without blocking, and the rest arrive as descriptors before the run's
  folder is removed, as sealed copies a descriptor kept by the run
  can't change; an output folder a run opened up drops every output;
  an input or output name with `/`, `\`, `:`, `.` or `..` is refused at
  `start`.
- **The key:**
  - `install` without a TPM stops unless `--no-tpm`;
  - with `--no-tpm`, the host-key notice appears in `install` and
    `status`;
  - `--no-tpm` with a TPM is refused;
  - `pair` makes a new key, and `pair --restart` another, also while a
    stub keeps connecting during it;
  - a TPM that systemd can't use for want of its libraries stops
    `install` and refuses `--no-tpm`;
  - `forget` leaves only a placeholder, also when it is stopped
    between its steps;
  - a state file sealed under one pairing's key doesn't open under
    another's;
  - the key still opens after PCR 11 changes (swtpm), with a signed-PCR
    public key present on the system;
  - a link or a FIFO planted where the state file was is refused by
    `pair --restart`, `forget` and uninstall, and root follows neither;
  - after the TPM is cleared, `status` says the key can't be unsealed,
    and `pair --restart` pairs again without any `systemctl` command
    by hand.

  With a TPM, these run against a software TPM (swtpm) in the VM.
- **The accounts:**
  - `install` refuses a member who is an administrator, or who isn't a
    local account, with its text;
  - **the administrator checks (§11)**, on the measured distributions:
    Ubuntu 24.04 and 26.04, Debian 12 and 13, Fedora 44 (and Linux
    Mint, whose stock `sudoers` is said to hold `NOPASSWD` rules for
    every user: measured, and if so said in the README as a refusal).
    Each of these members is refused by `install`, at a run start (the
    `admin` message, then `member_is_admin`) and by the elevated
    `status`:
    - in each refusing group, by name and by an aliased gid; in `staff`
      with `/usr/local/bin` writable by it;
    - with an empty password, with root's empty, with another uid-0
      account, and with another account's empty while `su` has
      `nullok`;
    - a `NOPASSWD` rule for one command only (`/usr/bin/apt`), one
      through a group, one through `ALL`, one through a netgroup, one
      with a run-as user other than root, one for another host;
      `!authenticate` in `Defaults`, in a command's `Defaults` and in a
      rule's options; `exempt_group`; a negative `timestamp_timeout`,
      and one of two days; an unknown `Defaults` entry (told as "could
      not check"); a policy plugin other than `sudoers_policy`;
    - a `doas` `nopass` rule, and an unparseable `doas.conf`;
    - `pam_permit` as `sufficient` in `/etc/pam.d/sudo`, `pam_wheel
      trust` in `su`, `pam_u2f` with `userpresence=0` as `sufficient`,
      a passwordless stack in a `console.apps` service, an unknown
      module in `polkit-1`;
    - a polkit grant, by a `.rules` file, of an `auth_admin` action not
      on the allowlist (asked of the kind of subject whose default is
      `auth_admin`), of each always-refusing action, and of an
      `exec.path` action not on the allowlist, each asked in an active
      session, an inactive one and with no session; Fedora's stock
      package grant without the rules file;
    - the Docker socket reachable through an access list; a readable
      `/etc/kubernetes/admin.conf`;
    - a `sudoers` include, a PAM file or a polkit rules folder that the
      member can write;
    - `sudo -ll` failing, provoked by `sudoers: sss` in
      `nsswitch.conf` with sssd stopped and by a `sudoers` include
      that can't be read; a second setuid `sudo` the code doesn't know.

    And these are **not** refused: a user made with the groups each
    distribution's installer gives its first user (Ubuntu 24.04:
    `adm cdrom sudo dip plugdev users lpadmin`; Debian 12: `cdrom
    floppy sudo audio dip video plugdev users netdev bluetooth lpadmin
    scanner`; Fedora: `wheel`; Ubuntu 26.04 and Debian 13 measured on a
    desktop install in the PR), with the stock `sudoers`, PAM stacks and
    polkit rules (and on all six desktops the rules file of §11.4,
    listing the member; without it, the grants it covers refuse, with
    the file named; with it in place
    those grants ask for the password, which shows the file sorts
    before the stock ones on each measured distribution),
    in an active session where it can mount a USB disk and power off;
    a rule with `rootpw` and a root password set; a `NOPASSWD` rule for
    another user; a member without `sudo` installed; a computer without
    polkitd. Each stock distribution's `sudo -ll -U` output parses with
    no unknown `Defaults` entry, and every stock grant is on the
    allowlist, which also confirms that Ubuntu's `upgrade-system`
    neither installs nor downgrades. The reported settings (`adm`,
    `systemd-journal`, `video`, `tty`, `timestamp_type=global`,
    `!tty_tickets`, a 60-minute timeout, `persist`, `auth_admin_keep`,
    an allowlisted grant) appear in `status` and refuse nothing. If any
    stock member is refused, it goes back to the owner before the PR
    merges;
  - the probe thread can't open a root-only file and is discarded after
    its probes; a probe to a socket that never answers times out; the
    no-session subject holds no inherited descriptor, and one the member
    kills mid-check gives "not checked";
  - **measured with a probe of this rule** (card GC #16419; the probe
    asks polkitd for every action it lists and every subject below, and
    judges the answers as this section does): stock desktops with the
    first user's groups (`sudo` and `lpadmin` on Ubuntu and Debian,
    `wheel` on Fedora, and on Arch, whose image has no stock user, a
    first user added to `wheel`), an active local session from autologin on tty1,
    an inactive one from a VT switch, and the member signed in nowhere;
    each subject asked through a process, a transient system service as
    the member, and a transient unit of the member's own service
    manager:

    | Distribution | polkit | Actions | Active, without the rules file | With it |
    |---|---|---|---|---|
    | Ubuntu 24.04 (`ubuntu-desktop-minimal`) | 124 | 289 | cups-pk-helper's five and PackageKit's `trigger-offline-update` refuse | every subject passes |
    | Ubuntu 26.04 (`ubuntu-desktop`, GNOME 50) | 127 | 321 | cups-pk-helper's five and PackageKit's two offline triggers refuse | every subject passes |
    | Fedora 44, the Workstation group on the cloud image (`VARIANT_ID=cloud`; GNOME 50) | 127 | 519 | PackageKit's install, remove and two offline triggers, and dnf5daemon's two, refuse | every subject passes |
    | Debian 12 (GNOME) | 122 | 256 | PackageKit's `trigger-offline-update` refuses | every subject passes |
    | Debian 13 (GNOME) | 126 | 278 | PackageKit's `trigger-offline-update` refuses | every subject passes |
    | Arch (the official image, GNOME; systemd 262.2) | 128 | 290 | the four `sysupdate1.cancel-*` refuse (mutter's backlight helper and gvfs's `gvfsd-admin` pass at their `/usr/lib` paths) | every subject passes |

    The five rows above Arch's were measured again for 0.1.5, active:
    without the 19-action rules file, with it listing the member (every
    subject passes), and with it listing another account only (the same
    refusals as without it: the file changes no account it doesn't
    list, GC #16962); the kind of each session was read back only from
    actions outside the file. The shipped defaults of PackageKit's
    offline triggers (`any`, `inactive`, `active`):
    `trigger-offline-update` is `auth_admin`, `auth_admin`, `yes` on
    Ubuntu 24.04, Fedora 44 and Debian 12 and 13, and `auth_admin`,
    `yes`, `yes` on Ubuntu 26.04; `trigger-offline-upgrade` is
    `auth_admin` throughout (its grant on Ubuntu 26.04 and Fedora 44
    comes from their rules for the administrators' group). The inactive
    and no-session results are from 0.1.3's runs, before the offline
    triggers left the allowlist: with the member signed in nowhere every
    distribution passes without the rules file too, and inactive every
    one does but Ubuntu 26.04, whose inactive session the shipped `yes`
    above now refuses without the file: measured again for 0.1.5, its
    inactive session refuses `trigger-offline-update` without the file
    and passes with it naming the member. The last runs asked each subject
    by a root-opened pidfd on polkit 126, 127 and 128 (Debian 13, Ubuntu
    26.04, Fedora 44, Arch), by pid on 122 (Debian 12), and by pid on Ubuntu
    24.04's 124 as well, since its `busctl` (systemd 255) can't pass a
    file descriptor (the checker's own D-Bus client must); on the five
    other than Arch (whose run recorded the verdicts above, the pidfd,
    the skipped `manager` session and the system service's `allow_any`,
    and nothing of the rest; its system service's read-back, as the run
    printed it: 78 of its 270 refusals explained by `allow_any` and not
    by the active kind, and 0 the other way),
    a process of the service manager was
    asked on every desktop, every session's kind was consistent with polkitd's answers, and no process of the
    member's held other groups than the database gives. Their old `.pkla`
    folders are root-owned with no group or other write wherever they
    exist (`/var/lib/polkit-1/localauthority` `root:root 0755` on Ubuntu
    24.04 and 26.04, Debian 12 and Fedora 44; `/etc/polkit-1/localauthority`
    `root:polkitd 0750` on Fedora 44; neither on Debian 13), so the input
    check passes them. On Fedora, FirewallD granted
    nothing: the Workstation group install on the cloud image keeps the
    server choice file, and polkit loads the desktop choice's rule for
    `wheel` only when it is linked, as a Workstation install links it.
    So FirewallD's four refusals on a Workstation are still measured in
    the `install` PR (below). In every run on those five the kind of each
    no-session subject was read back
    from polkitd's own refusals: a kind is taken only when it explains
    at least five refusals the other kind doesn't, and the other
    explains none it doesn't. The system service was judged with
    `allow_any` every time (for example 129 refusals against 0 on Fedora
    44), and the unit of the member's service manager by the display
    session's kind, active or inactive (12 against 0 on Fedora 44, 34
    against 0 inactive on Debian 12). The test repeats this on each
    release's stock desktops, and a stock grant not on the allowlist
    goes back to the owner;
  - polkitd is never asked about a `unix-session` subject; each session
    is asked through one of the member's processes in it, never its
    leader; a session with no such process is "not checked"; a
    `manager`-class session is skipped (its manager's unit is asked as
    its own subject); a seatless session (SSH) is
    compared with `allow_any`;
  - an action granted only through `imply` by a grant whose own default
    is `no` or `auth_self` refuses, and so does one implied through two
    levels; `login1.set-wall-message` through `power-off` is accepted;
    `manage-units` granted while an accepted grant implies it refuses;
  - gvfs's `file-operations-helper` refuses while `file-operations` is
    granted to any subject asked, answers with an error, or challenges
    where its default for that kind isn't `auth_admin*`;
  - an allowed helper program changed after `install` makes its action
    "could not check"; a stale pacman `db.lck` keeps the result "not
    checked", naming the file;
  - the recorded `yes` defaults count for that kind of subject only: a
    rule that grants `sysupdate1.update` to the no-session subject
    refuses;
  - `dkms-test` or `akmods-test` with another program or `exec.argv1`
    refuses; a grant over a default of `no` refuses;
  - the subject in the member's service manager, by the route of
    §11.4 (started from root by the checker oneshot, which reaches the system
    bus as its unit is; §11.4 "The caller"), opens no
    session (the probe's
    `systemd-run --user --machine` route does open a transient one) and
    is judged by the display session's kind, on systemd 252 too (whose
    `StartTransientUnit` from root succeeds without `CAP_SYS_ADMIN`,
    which the checker oneshot's bounding set lacks: systemd lets uid 0 through
    itself, with no polkit call; measured on Debian 12); for
    a reported pid outside `user@<uid>.service` or with other uids,
    polkitd isn't asked and the subject is "could not check"; a hop that
    fails or is blocked is "could not check"; a process the member names
    there instead (another program, unit or drop-in) gets the same
    answer while no rule reaches the process, and a rule that reaches
    it makes every process subject's clear answer "not checked";
  - a rules file outside the grammar, unlisted or listed for group
    absence only, makes a clear answer "not checked" with
    `rule_reaches_process` and an admin answer stays admin; every form
    §11.4 names ("Rules that reach the process") is a test case, in an
    `addRule` and in an `addAdminRule`, and also after a group finding
    in the same file; a group reason alone (`neg_group` and the other
    four) doesn't refuse it, and `group_name` does; a name beginning
    with `.` or `#` refuses; `detail` holds the first failing file and
    line, in its alphabet and length;
  - on polkit 124 and later a rule deciding on `subject.system_unit`
    sees the session's scope for a session subject and
    `user@<uid>.service` for the manager's (measured on Fedora 44 with
    a pidfd; a pid-only subject showed none);
  - a grant over `auth_self` refuses; a process of the member's holding
    a group beyond the database's makes polkit "could not check";
  - a rootless container: measured on Fedora 44, a plain `podman run`
    container's processes hold no groups (accepted, being outside the
    first user namespace), and a toolbox container keeps the member's
    groups (`keep-groups`); both pass, and a container process holding a
    group beyond the database's and outside the member's subgid ranges
    is "could not check polkit". Measured on Fedora 44 with rootless podman: `alpine:3.20
    sleep 900` runs as the image's root, whose groups (0, 1, 2, 3, 4, 6,
    10, 11, 20, 26 and 27) map, 0 to the member's own gid and the others
    to the member's subgids (524288 and up, inside `member:524288:65536`),
    so its process holds those subgids; it passes (no "could not check",
    no refusal), and with a group added at gid 530000, inside that range,
    every subject is "could not check polkit" (the overlap check: the
    probe's `getent` scan of the range found the group). A subgid range overlapping a resolved group is "could
    not check", and so is a `getent` that exits other than 0 or 2 (a
    stub at `/usr/bin/getent` that exits 1), is missing (`/usr/bin/getent`
    removed) or passes its time limit (a stub there that sleeps), and an
    unreadable `/etc/subgid`; a changed `/etc/subgid` or
    `nsswitch.conf` digest gives "not checked" at a run start until the
    oneshot has scanned again, and a local group added inside the range
    is seen at the next run start; a process whose `uid_map` and
    `gid_map` aren't the identity is outside the first user namespace,
    read by the helper with its own capability set (no
    `CAP_SYS_PTRACE`), and one whose maps can't be read is compared
    exactly. Measured on Fedora 44, with `/proc` remounted and the
    member's three processes counted by root with and without
    `CAP_SYS_PTRACE`: `hidepid=invisible` with no `gid=` hides none
    (3 and 3) and the probe passes; `hidepid=invisible,gid=10` hides
    all three from root without `CAP_SYS_PTRACE` (3 and 0) and the
    probe, judging as the helper would, gives "could not check" for
    every subject; so does `hidepid=ptraceable,gid=10` (3 and 0; under
    `ptraceable` the group doesn't count). The test
    also checks that a `status` read failing other than for a process's
    end is "could not check";
  - **the manager subject, asked by the checker oneshot** (0.1.20): a
    `.policy` file or a rule changed while the member is signed out is
    seen at the next run's request once the manager runs, with no
    elevated `status` and no stored answer; with `user@<uid>.service`
    `inactive` or `failed`, or absent, the subject is not asked and the
    run is not refused for it; with it active, a hop that fails or times out, no pid or two
    pids in the waiting unit's cgroup, or a confirmation that differs
    gives "not checked" with `checker:hop_subject`; a manager that
    starts, stops or restarts during the pass, or is in any state other
    than `active`, `inactive` and `failed` (`reloading`, say), gives
    "not checked"; `install` leaves the subject to the first run and the
    elevated `status` starts no hop;
  - a member taken out of `wheel` or `sudo` while signed in is "could
    not check: sign out and in again" (measured on one desktop with a
    caller on the bus, to show polkitd judges the held groups there);
  - a `.policy` file that is a link (Fedora's FirewallD) is checked
    through to its target; a file with no recorded digest, or more than
    one owner, is "could not check";
  - on a pacman distribution (Arch): measured by hand on the official
    image, the `mtree` SHA-256 and size match the installed files for
    malcontent's `.policy`, `/usr/lib/mutter-backlight-helper` (mutter
    51.1-1) and `/usr/lib/gvfsd-admin` (gvfs 1.62.0-3); a comment
    appended to a file changes both its digest and its size (while
    `pacman -Qkk` also flags a changed time alone); an unowned copy
    under `/usr/local` gives `No package owns`. The test checks that such
    a `.policy` file, and one whose content differs from its package's
    `mtree` digest or size, refuse through the package check, that two
    local entries with the same `%NAME%` are "could not check", and that
    the oneshot waits for `db.lck`; the stock desktop's grants are
    measured as above;
    mutter's backlight helper and gvfsd-admin at `/usr/lib` are
    allowed as at `/usr/libexec` (gvfsd-admin only under its gate),
    and a `sysupdate1.cancel-*` grant refuses for every kind of subject,
    while the rules file makes each ask for an administrator;
  - **the policy-check pass's time and its writes** (0.1.14): three
    pairings, two with a held lock, over two passes: the pass makes one
    wait for the package lock and 5 minutes in all, every wait takes
    the lesser of its limit and the time left, a stale lock gives
    `pkg_locked` after one round and the text names the file, a run
    works out every result, compares what it read, and then writes, the
    deadline touches only those not yet written, the 60 seconds are one
    end for all late writes (free locks first, then another round), and the
    pairing whose last part that wasn't a deadline is oldest goes first
    in both passes, a deadline not moving its place (its
    `order_boottime` is carried forward within the current boot, and a
    part from another boot counts as the oldest; a deadline part after
    a reboot writes 0);
  - **an old clear** (0.1.14): a pass whose write fails leaves the old
    `admin.json`; a change to D, M, `/etc/subgid`, `nsswitch.conf`, an
    allowed helper program's content or its link target, or a new build
    of the agent, makes the old clear "not checked" at the next run
    start; a change to the package records alone doesn't; the pending
    marker is set before the wait for the lock, again after it, and
    gone after the last comparison found no change, is root's and in
    `/var/lib/vettid-policycheck/` (a reboot keeps it), and outside the
    pairing's lock; with it present the helper reads "not checked" and
    asks for a run, also when every code is one that never asks; a write
    that fails
    leaves it; a marker that can't be set leaves the pass's record
    without an end; a pass killed before its first write leaves a record
    with no end, which the helper reads as a marker for every pairing
    when it is from another boot or older than 720 seconds; an error reading the folder,
    or its absence, counts as a marker; a good write by `install` or the
    elevated `status` removes the marker and lifts an unfinished record
    for that pairing only, and only when its part was written in the
    current boot and the record is from another boot or older than the
    part (so a part written after a reboot lifts the unfinished record
    from before it); a pass
    removes the markers of pairings that are gone; a dead pass followed
    by a new one, in the same boot and after a reboot, leaves
    `pending-<n>` for every pairing before the new start is written; a
    full disk (the record's start can't be written: `last-pass` is
    removed and counts as a marker; a result that isn't clear with no
    marker and no `admin.json` write: that file is removed; both
    logged) and a read-only disk (an old clear can stand) are as
    §11.4 and §11.6 say; an allowed userdb service that starts or
    stops,
    or an allowed entry that appears and goes, changes no digest and
    keeps a good clear, while a record, an unknown entry, an sssd path
    or
    an nscd socket does; the pass keeps a pairing's folder open from the
    listing to the write;
  - **a pairing uninstalled or replaced** (0.1.14): one removed during a
    pass, and one removed and installed again (also for the same
    member, by its folder's device and inode), get no write and no new
    `lock`; uninstall's rename comes after a good wipe and seal, a
    failed
    wipe leaves the paths in place, and a rerun finishes a
    `.removed-<n>-*`; the pass writes only for the pairing and member
    uid it
    checked; a pairing whose group can't be resolved is skipped and
    logged, with no guessed group; one whose `service.json` can't be
    read gets `policycheck:config` and doesn't stop the others;
  - **asking again** (0.1.14): every "not checked" policy part asks for
    a run, whatever its code; a digest mismatch asks too; the first request's time
    restarts only at a clear or admin part whose digests all match and
    with no pending marker; requests during a pass are answered by one
    more pass; the ten minutes count from the end of the last pass; a
    request is made when the helper checks, never by a timer; a record
    from another boot, or an end in the future, counts as long ago; ten
    minutes are also counted from the helper's own last request, so a
    missing record doesn't make every check ask, and the first check
    after a cause appears does ask;
  - **group sources** (0.1.14), each for the subgid scan, the checker's
    held-groups scan and the helper's: `files`, `files systemd` and
    `files [SUCCESS=merge] systemd` with empty or absent userdb
    folders, and `files systemd sss` with no sssd path, pass, and so do
    `io.systemd.NamespaceResource` and `org.gnome.DisplayManager`
    listening; a `passwd:` line that doesn't begin with `files`, or has
    `[SUCCESS=continue]` or `[SUCCESS=merge]` after it, or a later word
    that refuses, refuses, and the userdb folders are checked when only
    `passwd:` names `systemd`; a socket at `/run/nscd/socket` or
    `/var/run/nscd/socket` refuses, naming it; a
    `group:` word that is not known (`ldap`, `nis`, `compat`, `sss` with
    a path present), a missing `group:` line, an `initgroups:` line with
    an unknown word, and an unknown action refuse with `groups_source`
    (`groups_db` only when the groups themselves can't be read); a
    `*.group`, `*.membership` and `*.user` record in each of the five
    userdb folders refuses, naming the path; an unknown service
    listening in `/run/systemd/userdb/` refuses; `/etc/sssd/sssd.conf`,
    a file in `/etc/sssd/conf.d/`, a file in `/var/lib/sss/mc/` and
    `/var/lib/sss/pipes/nss` each refuse; an unreadable `nsswitch.conf`,
    folder or file refuses; a change between the two reads gives "could
    not check"; a change to any of them after a pass is "not checked" at
    the next run start; `detail` is `<source>:<path>` in its alphabet
    and length;
  - **group sources, parsing** (0.1.15): each refusal of the closed
    list (`passwd:` with an action, a repeated word, `files` not first,
    any other word, a bracket that isn't exactly `[SUCCESS=merge]`,
    `!`, `continue`, `return`, several clauses or blanks in one
    bracket) and each stock form (`files`; `files systemd`;
    `files systemd sss`; `files [SUCCESS=merge] systemd`; that with a
    merge after the last word; `sssd` plain and with group-merging)
    pass or refuse as listed, and authselect with-tlog, with-altfiles,
    nis and winbind refuse; a backslash at a line's end doesn't join the
    next; `group ldap` (no colon) refuses; `GROUP:` is ignored as glibc
    ignores it; a line given twice refuses; no `passwd:` line refuses; a
    bracket that doesn't parse refuses; a last line with no newline
    refuses; `ENOTDIR` counts as present; a refusal found only in the
    second read refuses; a listed service that is not a socket refuses,
    `io.systemd.DropIn` and `io.systemd.NameServiceSwitch` pass as a
    link
    to `io.systemd.Multiplexer` in the same folder and refuse as any
    other link, and a hidden entry refuses; `detail` keeps its start;
    the subgid scan gives `subgid_groups_source`;
  - **the units' `/run/systemd`** (0.1.15): the goldens of the
  policy-check
    unit and of both helper unit variants; the helper's hidden checks
    with an absent `/run/systemd/private`, `io.systemd.Manager` and
    userdb count as hidden, and an entry that isn't an empty node shows
    through; root tests with the real units, including the helper's view
    (root's, 0700, a read-only bind, the run's accounts can't list
    it) and the refusals of a view that is missing or not whole, and of
    a listing without `io.systemd.DynamicUser`; the group sources are
    read by names, `lstat` and `readlink` only, with `O_CLOEXEC`; each
    unit is started on Fedora and AlmaLinux with SELinux enforcing
    (§11.3's release line);
  - **the view, the journal and the resolver** (0.1.15): a view that is
    given refuses first whatever `nsswitch.conf` names (missing, no
    bind,
    wrong owner, wrong mode); `io.systemd.DynamicUser` that is listed
    but
    not a socket at the `lstat` refuses; the refusal comes before any
    digest at the around-reading, the scanner and the policy check, and
    the digest is the same at the three callers on a healthy machine;
    the
    helper's scan given its view refuses for a missing one (a scan given
    the real folder fails the test) and its journal line is written, in
    the production wiring; the two member texts are those of §11.4; a
    resolver socket name outside `A-Z a-z 0-9 . _ -`, or with a colon,
    or not a direct child of `/run/systemd/resolve`, is refused before
    anything is written; the unit has no `notify` bind, and each journal
    socket has a client; the copies, each in a resolver folder of the
    test's own (never the host's): a changed file reaches a new run and
    a
    running one after a later copy; a missing file gives no copy and the
    run goes on; an unsafe file (a link other than `stub-resolv.conf` to
    `resolv.conf`, a file others can write, one over 64 KiB, another
    owner) is not copied, the old copy is removed and it is logged; the
    copy folder not root's gives no copies; a run can't write under
    `/run/systemd` (measured by hand from its own user namespace; no
    test uses one); a kept resolver socket that isn't a socket, or is a
    link, refuses the start with `kept_socket`; a run can't reach the view
    by
    path, through the helper's `/proc` entries or its namespace; a name
    resolves through the kept socket; two pairings keep their own views
    and copies; a killed helper starts again. The root tests that run on
    the ubuntu CI runner are on its must-pass list. The enforcing form
    of the hidden-path tests, where the empty node is mounted over each
    hidden socket from outside with `nsenter` (SELinux refuses systemd's
    own `mounton`), runs on CI, in the second hidden-path run of
    `ci.yml`; only SELinux enforcing itself is checked by hand, on
    Fedora and AlmaLinux, before a release (§11.3's line);
  - **group sources against glibc** (0.1.15): a differential test over
    generated `nsswitch.conf` files (blanks, tabs, comments, case,
    actions, `!`, NUL, no final newline, over-long lines), run against
    real glibc: wherever glibc would take a group or passwd entry from a
    source other than `files` (and `systemd` under the folder rules),
    the scan never calls the file files-only. It also generates every
    combination of the allowed forms (orders, merge positions, with and
    without `initgroups:`): all of them must pass and give the local
    file's answers. A glibc crash on a refused text is counted; on a
    passed text it fails the test;
  - **the unit** (0.1.14): the capability set is `CAP_DAC_READ_SEARCH`
    and `CAP_CHOWN` and `admin.json` keeps its group; rpm's `-shm`,
    `-wal`, `.rpm.lock` and `.keyring.lock` are writable and the main
    database file is unchanged after a pass; an empty database folder
    gives `pkg_database` and no database is made; a database folder
    other than the two gives `pkg_database` before any `rpm -q`; with
    no address family (`RestrictAddressFamilies=none`) and a network
    module's word is refused before it is used; the unit killed at 720
    seconds leaves nothing half written, and its next start works;
  - **the texts and codes** (0.1.14): each of `pkg_locked`,
    `policycheck:deadline` and `policycheck:config` shows its text;
    `external:policycheck` shows the "not available in this build"
    text;
  - **boot and names** (0.1.14): with a stale package lock at boot the
    system reaches "running" without waiting for the pass, and the pass
    runs once, 2 minutes after boot (allowing the timer's accuracy and a
    pass already running), from `vettid-policycheck.timer`; `install`
    starts one pass, and a timer enabled long after boot adds no second;
    the installed units are `vettid-policycheck.*`, and a pairing named
    `polkitcheck` has no unit of that name;
  - **rules on the unit** (0.1.14): `subject.system_unit == "x.service"`
    in an `if` with no `else` that returns only `polkit.Result.YES`
    passes, also with a nested return; under `!`, with `!=`, with a name
    not ending in `.service` or beginning with `user@`, with a computed
    string, in an `if` with an `else` or with a return of another
    result, or used any other way, it refuses `polkitscan:system_unit`;
    `subject.no_new_privileges` in any form refuses
    `polkitscan:no_new_privileges`; a leftover rules file refuses on a
    computer without polkitd; the group questions are as before;
  - the rules file names the member: the member passes; naming another
    account instead, the member gets the stock behavior (the same
    refusals as without the file), so the file changes no account it
    doesn't list, and a second account active in its own seat session
    keeps its stock answers with the file (measured on Arch, polkit
    128: `sysupdate1.cancel-update` is `yes` for it with and without the
    file, `auth_admin` for the member with it; a `su -` process isn't
    such a session, since it lands in the caller's); `forget` of one
    pairing keeps another's entry, and two
    pairings for one member keep two; a member name with a quote or a
    backslash, or a file not in the tool's format, is refused and the
    file printed; a process of the member's under a subordinate uid (a
    rootless container with the system bus mounted) is asked for an
    administrator with the file, both one holding only its subordinate
    gid and one that keeps the member's groups (not measured yet); a
    `forget` of the last entry leaves no file, and a leftover temporary
    file is removed at the next write;
  - PackageKit's `trigger-offline-update` and `trigger-offline-upgrade`
    granted refuse, whatever their defaults, and ask for an
    administrator with the rules file; `clear-offline-update` granted
    refuses nothing;
  - the stock user is not refused when `install` runs in a desktop
    terminal, nor when a run starts with the member signed in at the
    desktop (the no-session subject, under the checker oneshot, compared
    with `allow_any`, §11.4);
  - `org.freedesktop.systemd1.manage-units` or `pkexec` edited to `yes`
    in its `.policy` file refuses; another action's `.policy` file
    changed to `yes` refuses through the package check;
  - the allowlisted updates are upgrade-only on Ubuntu and Fedora:
    PackageKit's `UpdatePackages` with the id of a package that isn't
    installed, of an older version, or of a kernel (an install-only
    package); `UpgradeSystem` to an older or a branched release; aptdaemon's upgrade with `pkg=version`. Each
    fails or asks for the password; one that doesn't takes its grant off
    the allowlist;
  - a rule that grants an action to an inactive or non-local subject
    only is asked and judged by that subject's default;
  - with `sudoers: sss` in `nsswitch.conf`, the host-name grants and
    NetworkManager's `settings.modify.system` refuse;
  - `fwupd`'s `OnlyTrusted=false` makes `update-internal` refuse;
  - a real package update that rewrites a `.policy` file ends "clear"
    with no elevated command: the oneshot waits for the update to end,
    and runs start again once it has checked;
  - Fedora's firewalld with each choice file (desktop and server): the
    `.info` actions are reported, the four others refuse until the
    rules file is in place; the stock `addAdminRule` files of each
    measured distribution read as literal lists;
  - measured and written in the `install` PR: the owner and mode of `/etc/polkit-1/rules.d`
    on each measured distribution (`root:polkitd 0750` on Ubuntu 24.04
    and 26.04 and Fedora 44, already measured); cups-pk-helper's action
    ids at the version each distribution ships (upstream checks
    `printer-default` where the registered id is `printer-set-default`,
    so the allowlist is checked against the shipped version's checks); ModemManager's
    `Device.Control` on Debian and Ubuntu; FirewallD's grants on a
    Fedora Workstation install (the desktop choice file linked);
    Ubuntu 24.04 again with the checker's own D-Bus client, whose pidfd
    the probe's `busctl` couldn't send there; the polkit rules folders'
    owner on
    each distribution; Silverblue's rpm-ostree
    grants; the package check's time at `install`; the recorded defaults of the named actions; whether
    `sudo -V` prints the parsed `Defaults`; whether a session subject
    can return a kept authorization on the other distributions (Fedora
    44's is measured, §11.4); parsing `sudo-rs`, a condition
    for that PR;
  - (0.1.26) measured, snapd 2.78 on Ubuntu 26.04: no snap of a stock
    install ships a `.policy` file; snapd writes one only for a snap
    that uses its polkit interface once an administrator connects that
    interface by hand, byte for byte the snap's own copy, and only
    snapd's state records it. The package check counts it as a file no
    package owns (§11.4), with no exception (GC #39516);
  - a `NOPASSWD` rule added after `install` refuses the next run, and
    every tool and proxy after it, with `member_is_admin`; removing it
    and running the elevated `status` restores the tools;
  - the checks run inside the helper's unit as written, its sandbox
    and capabilities included (§11.5), within their bound; the helper's
    and the policy-check and checker oneshots' units have no
    `PrivatePIDs=`, private PID namespace, hiding `ProtectProc=` or
    `ProcSubset=`, or `PrivateUsers=`, so the `/proc` scan sees the
    host's processes;
  - a proxy opened by a member who never starts a run is checked
    (`check`), and refused once a `NOPASSWD` rule is added;
  - the elevated `pair`, `forget` and `status` leave no sudo time stamp
    for the member, at their start and their end, with the original
    `sudo` and `sudo-rs` (which names its files by uid): with a `sudo` of
    1.9.15 or later (the uid's file) and an older one (the name's file),
    and with a name lookup that fails (the uid's file still goes; 0.1.6);
  - a check that can't be completed (polkitd stopped) refuses that run
    only, after the wait, and the next run, with polkitd back, asks
    afresh and starts on a clear;
  - the check per run (§11.4, "Who asks"; the owner's wait, GC #29775):
    a run waits and starts on a clear result; a timeout refuses it as
    "not checked" with the text to try again; a result that is old, or
    was made for another request, is rejected; a result for another
    member or from another boot, one that is unreadable, a link, or in a
    folder chain a runner could change, and one whose own content is
    "not checked", refuse the run; a policy change between runs (a rule
    granting the member added, the actions or `polkitd.conf` changed) is
    seen by the next run, and one made while polkitd hasn't loaded it
    isn't used; a member with no session is checked (the no-session
    subject only) and runs on a clear, logind's "not logged in or
    lingering" counting as no sessions; logind down or any other logind
    error gives "not checked";
    a session opened or closed during the check discards that answer
    and the check asks again or gives "not checked"; no run is refused
    for being first; and the helper never calls `StartUnit` (0.1.6);
  - the held-groups scan runs in the helper at each run start and proxy
    opening, and a process holding a group the database doesn't give
    refuses the run (0.1.6);
  - a run can't call `SetUserLinger` (a root test attempts it as the
    runner and expects refusal; vettid-agent's
    `TestRootRunHelperCannotSetLinger`, merged), the helper itself can't
    reach `/run/dbus` (`TestRootRunHelperCannotReachTheBus`, added by
    vettid-agent#126, not merged), and a runner can't start a transient
    unit or turn on linger through systemd's Varlink sockets (the code
    PR hides every Varlink socket under `/run/systemd` a runner can
    reach that serves any interface outside `io.systemd`,
    `io.systemd.service`, `org.varlink.service`, `io.systemd.UserDatabase`
    and `io.systemd.Resolve`; a root test tries a transient unit through
    every socket left, a runner is refused `io.systemd.service`'s
    `SetLogLevel`, `GetEnvironment` and `Reload`, and a runner resolves a host name, §6; 0.1.6);
  - past thirty starts in sixty seconds the connector refuses the run with
    the plain notice and `status` says so, with the unit's real start
    limit and no test override (0.1.6);
  - the member's account can't read the state, the run root or a run's
    secret, and the run root isn't on any disk;
  - a connector or runner account made the member's, or put in
    `sudo`, `wheel`, `admin`, a refusing group or a group §2 keeps
    apart, or given a sudo, `doas` or polkit grant, refuses runs and
    proxies;
  - `rules-file --write` leaves the file root-owned, 0644, and the
    granted actions then ask for the password (the four printer actions
    and `server-settings` on Ubuntu, the package and firewall actions on
    Fedora);
  - with `class-edit` alone, `PrinterAddWithPpdFile`, and a class method
    on a name that isn't a class, fail or ask for the password;
    `ClassAddPrinter` with a new class name creates nothing that reads a
    file;
  - `install` and uninstall leave nothing behind, except as said below
    for a state folder that can't be removed; the rules file loses
    the pairing's entry at `forget`, and goes once no entry is left
    (§2, §11.4). Uninstall removes the
    users, the groups, the `.deny` entries, the empty run-root mount
    point `/var/lib/vettid-agent-run/<n>/` (the run root's contents
    are a tmpfs of the helper's own namespace and go with the helper),
    `/etc/vettid-agent/<n>/` (renamed, under the lock, as the first step
    of removing it, after a good wipe and seal, to a name that isn't a
    valid pairing name, so that no pass makes a new `lock` in it,
    §11.4; a rerun finishes a renamed one), the credential, the
    pairing's four units,
    the checker oneshot's units and files (§2), and
    the last pairing's uninstall the shared policy-check units (the
    path units, the service and the boot timer).
    **Uninstall and the state** (not built yet, A5.6 part 5). **One
    thing is the owner's a, GC #29750 (question #29748), replacing the
    lead's earlier "like Windows" call, GC #29197: "stop, remove nothing,
    say why (the key is already replaced)", when `state-wipe` fails.**
    The lead's choices (chosen; not in the spec) come before that stop
    and after it:
    - **The order, and two exceptions to "remove nothing":** uninstall
      takes the pairing's lock, stops the socket and the service, ends
      the runners' processes and meets §9's preconditions (the cgroup
      empty, no runner process), then runs the sweeper for both slots,
      then `forget`'s steps (§5, `pair` step 4, as merged in
      vettid-agent#123): `state-wipe` as the connector's account, then
      the placeholder sealed whatever the wipe said. So the stop, the
      sweeper and the credential removal below happen before or as part
      of what a failed wipe leaves undone; the units stay stopped.
    - **Any failed seal of the placeholder** (a missing TPM, §5, whose
      way out is uninstall, or any other failure; a seal that isn't
      durable counts as failed) makes uninstall overwrite (best effort)
      and remove `data-key.cred` itself, root's own file in root's folder
      `/etc/vettid-agent/<n>/`, outside the state folder, before it
      decides the next step. With a durable seal the placeholder stays; the deletion is only
      this failed-seal branch. The key file is then gone, not replaced,
      and a copy of the old key may remain, which the message reports
      as it is (the owner's "the key is already replaced" holds only
      where the seal was durable).
    - **If `state-wipe` failed**, uninstall stops (the owner's a) and
      says that the state folder couldn't be wiped, and why. Its message
      reports the actual key outcome as `keyOps.forget` gives it
      (vettid-agent `keyops_unix.go`): the key replaced, or the case
      where a copy of the old key may remain, or the seal not durable, or
      stopped. It never promises that what is left can't be decrypted
      unless the key is known to be replaced; it reports only steps that
      were confirmed. The administrator fixes the cause and runs
      uninstall again.
    - **After a good wipe**, the merged `wipeStateFolder` removes only
      `vettid-agent.state` and its temporary files, so the folder may not
      be empty. Root then tries `unlinkat(…, AT_REMOVEDIR)` from the
      root-owned parent `/var/lib/vettid-agent/` (the connector's account
      can't remove its own entry there). If that fails because entries
      remain, uninstall **keeps the connector's account and group**, so
      that their uid isn't freed while files are still owned by it,
      removes the rest, names the folder and the account in its message,
      says to remove them by hand, and finishes; root never follows into
      the folder (§5, `pair` step 4). A rerun resumes: "not found" counts
      as done.

    Windows is the same in effect for a failed wipe: without
    `--keys-overwrite` it also stops (AGENT-PLAN 0.1.35,
    AGENT-SEPARATE-ACCOUNT 0.1.13). Linux has no `--keys-overwrite`, and
    root never overwrites or follows the state folder's contents.
  - Uninstall's tests (part 5): an empty state folder is removed with
    the account and group; a non-empty one is kept and reported with its
    account and group, which stay; a failed wipe with a durable seal
    leaves the placeholder sealed, stops, and reports the key outcome as
    `forget` gives it (replaced; or replaced with a copy of the old key
    possibly left); a failed wipe with a failed or not-durable seal
    overwrites (best effort) and removes `data-key.cred`, stops, and
    reports whether the removal succeeded (key file removed, a copy of
    the old key may remain; or removal failed); a good wipe with a failed
    or not-durable seal overwrites and removes `data-key.cred` the same
    way, carries on if the removal succeeded, and stops and reports if it
    failed; a
    rerun after each stop resumes and finishes.
  - **For part 5's design (a list, not a specification):** the forget
    outcome as a structured value, not text; uninstall calls `forget`'s
    steps, not `forget`, which retakes the lock, and leaves out its final
    socket start; a not-durable seal counts as failed; the removal order
    puts the accounts last, so a rerun can resume; "not found" counts as
    done.
  - `install --upgrade` keeps the state, regenerates the units and
    restarts the helper (ending its runs).
