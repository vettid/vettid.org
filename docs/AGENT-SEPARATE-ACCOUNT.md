---
title: AGENT-SEPARATE-ACCOUNT
status: approved by the owner 2026-11-05 (§9); design note. AGENT-PLAN and the code follow it; passages marked as built (with a vettid-agent PR) record the code
version: 0.1.23
date: 2026-12-26
owner: Al Liebl (Mesmer)
component: vettid-agent (the agent connector): install, process model, keys at rest, runs and proxies
related:
  - AGENT-LINUX-RUNTIME.md (0.1.6, draft) §11 — who counts as an administrator on Linux
  - AGENT-PLAN.md (0.1.50) AG1a, AG3, AG4, AG11, §4.2, §4.6, §4.7, §4.9, A3.8, A3.9, A5
  - VAULT-MESSAGING.md (0.101.0) §10.11 "Ways to use a secret", "Git transfers"
changelog:
  - 0.1.23: 2026-12-26, erratum (card GC #24510; vettid/vettid-agent#200,
    a measurement that is not merged): §3 (c), "A link held as itself":
    measurement (a) is made, and all four link classes are held as
    designed (three rounds, after the reviews). The numbers, what the hold doesn't stop, and what doesn't
    apply to a class are given there. Changed: the numbers are of the
    open itself, taken by a test's own process, since the installed
    binaries can't hold a link before the code exists. What only they can show
    is now a condition for merging that code, and the interim refusal
    ends with that merge. With AGENT-PLAN 0.1.50. Measurement (b), OneDrive,
    is still open.
  - 0.1.22: 2026-12-26, erratum with AGENT-PLAN 0.1.49 (card GC #15815;
    vettid/vettid-agent#192): §2, both places that say "never the
    runner's SID": one exception, each slot's runner's read-attributes
    entry on `runs` and on its own `runs\<k>` while git transfers are on.
  - 0.1.21: draft, 2026-12-25, with VAULT-MESSAGING 0.101.0 and AGENT-PLAN
    0.1.47 (card GC #15815; owner's answer a of 2026-12-25, GC #34208):
    §6 and §9: decision 8 a is narrowed. Hardened profiles and pinned
    control files are not built; instead a git transfer (fetch or push
    only) runs in a repository of the connector's own, which never reads
    the member's folder (VAULT-MESSAGING §10.11 "Git transfers"). Every
    other run of git asks each time, even with `each: false`; curl and
    ssh ask as before. The design below is
    kept for the record.
  - 0.1.20: 2026-12-25, erratum with AGENT-PLAN 0.1.46 (card #15814,
    vettid/vettid-agent#181): §3 (d), the service decides on the working
    folder's final path and the read-only check on the early report,
    before the value is written to the secret pipe, and for every run
    again on the final report. Said plainly there: the early decision
    rests on the launcher's report. (d) also names an operator's `--run-env` and the
    request's `env`, which the launcher has from its creation. (f)'s list
    of failures gains the two.
  - 0.1.19: 2026-12-20, erratum (owner, GC #31516; card #31495,
    vettid/vettid-agent#166): §3 "Logs": the one event that records a
    run ended because the member was found to hold Administrators
    (§5; `member_is_admin` on Linux) may also carry the run's request
    id, its slot and the number of processes in the run when its end
    began; no other event carries them. AGENT-PLAN A3.10b and A5.6 and
    AGENT-LINUX-RUNTIME §4 "Logs" point here.
  - 0.1.18: 2026-12-19, erratum with AGENT-PLAN 0.1.40, from what
    vettid/vettid-agent#144 (A3.8b part 4b-2, Windows) built: §5, "When
    the stub leaves": the service keeps one vault link per pairing that
    outlives the stub while runs keep something; when it closes (any
    pair or forget that takes its place, whatever its outcome; the vault
    connection stopping for good); except at the service's stop, a
    referred run already started goes on, its answer given to no one
    (a run within its tool call ends with the call); kept run
    answers are read only by a caller whose token user SID is the same;
    the request client's results outlive the stub only while the link is
    kept. The older "when the service runs" and "when the stub leaves"
    lines are qualified to match (locking doesn't end a stub). Open for
    part 4b-3: a run answered within the tool call still ends with the
    call, and a member found to hold Administrators closes a kept link
    (the lead's call, GC #30567). A build from main starts a referred
    run approved after its call ended; the release guard keeps any
    release from carrying it. No decision changes.
  - 0.1.17: 2026-12-18, erratum (the owner's a, GC #30126): §2, the
    ssh key file stays deleted, not overwritten, at a run's end (the
    service has no write on it, and OpenSSH refuses a key whose list
    grants the service); how to overwrite it is decided once the
    binding field owed to VAULT-MESSAGING exists.
  - 0.1.16: 2026-12-17, version cites only, with AGENT-LINUX-RUNTIME 0.1.6
    and AGENT-PLAN 0.1.38: the related list names them; nothing else
    changes.
  - 0.1.15: 2026-12-16, erratum with AGENT-PLAN 0.1.37, from what
    vettid/vettid-agent#117 (A5.5 part 9) measured and built: a missing
    `SeAssignPrimaryTokenPrivilege` grant makes `StartService` fail with
    1297 (ERROR_INCOMPATIBLE_SERVICE_PRIVILEGE), not 1314, and the
    CI test observed no event 7000; the stub names it from
    its own start, and `install --repair` gives the grant back (§3).
  - 0.1.14: 2026-12-15, erratum with AGENT-PLAN 0.1.36, from what
    vettid/vettid-agent#114 (`install --upgrade`, A5.5 part 7) built:
    §3's hold on scheduled tasks is now ended by `install --upgrade`,
    and only when the service stores the new pair and its own check of
    both top folders passes (the lead's call b1, GC #27976); an upgrade
    gives both runners a new password every time (a1). The Upgrade
    bullet is edited too ("not on Windows": the service is stopped after
    the hand-over), and the 0.1.11 note on the installer's hand-over now
    says plain install and upgrade have shipped.
  - 0.1.13: 2026-12-15, erratum with AGENT-PLAN 0.1.35, from what
    vettid/vettid-agent#113 (the Windows uninstaller) built: the state
    is deleted by the service's forget; uninstall overwrites the state
    folder's files only when that failed and `--keys-overwrite` is given, and
    otherwise stops before removing anything (the lead's call, GC
    #27920).
  - 0.1.12: 2026-12-14, erratum from what vettid/vettid-agent#112
    (A5.5 part 5) built, merged on the owner's go (GC #27864). §3,
    scheduled tasks: the deny on existing task files and folders is a
    stricter one than the top folders' (it adds delete-child, delete and
    write-owner; on a folder it is container-inherit, reaching the
    subfolders that inherit, and each task file the runner could change gets its own); the walk judges
    "could change" with an access check for the runner's groups; the
    install refuses a top folder that grants the runner more than its
    entry covers; the hold is kept only for a missing entry.
  - 0.1.11: 2026-12-13, erratum from what vettid/vettid-agent#100
    (A3.10c part 5a, the runner passwords and slots) built; §3, the
    runners' passwords: how the installer hands them to the service
    (the elevated `runners` operation), how the service keeps them
    (sealed under its DPAPI, one generation, replaced together), and
    how it tries them (every logon, at start and at each run, after a
    durable attempt mark; a password refused as wrong or for an unknown
    reason, or whose answer is lost, is not tried again in that
    generation, so no lockout by the service; a success or a refusal
    that does not last clears the mark; a refused slot waits for a new
    pair and the service's next start). §6 "Outputs": the mount point
    at `work\out` is measured, and the stub writes to the request's
    output folder as AGENT-PLAN A3.8b says. §3 and §4: the elevated administrator's operations listed
    as built (also the live query and `runners`), with `pair` and
    `forget` narrowed on Windows as AGENT-PLAN A5.5 says. AGENT-PLAN
    0.1.31.
  - 0.1.10: 2026-12-09, erratum, the lead's call from what
    vettid/vettid-agent#92 (A3.10c part 3, the run folders) built and
    its blind reviews (Opus, codex-test, four rounds) checked; §3
    `key/`, two changes of wording, no change of what is allowed:
    (1) the service makes `key/` with `NtCreateFile` and `FILE_CREATE`
    (with `FILE_DIRECTORY_FILE` and `FILE_OPEN_REPARSE_POINT`, relative
    to the service's held handle on the slot's folder, now defined),
    not `CreateDirectory`: the create fails, as `CreateDirectory` does,
    if anything is at that path, and never follows a link at `key/`;
    (2) the `key/` entry removal opens `key/` with
    `FILE_OPEN_REPARSE_POINT` and **without backup semantics** (no
    `FILE_FLAG_BACKUP_SEMANTICS` and no `FILE_OPEN_FOR_BACKUP_INTENT`),
    and (3) a sentence says that every open the service makes of a
    slot's run folders and what is in them is made that way (the
    launcher's opens of `cwd`, §2, and the elevated repair are not
    changed): with backup intent, an enabled backup or restore
    privilege can grant requested rights before the access list is
    checked, and in CI a test process holding `SeBackupPrivilege`
    emptied a folder the real service could not; what the service
    reaches is what the lists grant it. The service holds no backup or
    restore privilege (§3), so nothing it may do changes. AGENT-PLAN
    0.1.30.
  - 0.1.9: 2026-12-09, erratum, the lead's call from what
    vettid/vettid-agent#90 (A3.10c part 2b, the service's start of a
    run) measured on windows-2025 (#90 reviewed blind: Opus,
    codex-test, GC #24633). §2 step 9, two changes; what proves the
    launcher gone is unchanged (an open failing with
    `ERROR_INVALID_PARAMETER`, or a process with another creation
    time), and neither change lets the program reach the launcher:
    (1) the service closes the server ends of the report pipe and, while open, the secret pipe (not the program's standard
    input or output) together with its launcher handles, before the
    launcher-gone check: a named
    pipe's server end was measured keeping a reference to its exited
    client, which stayed openable by its id with its creation time
    while a system-wide sweep found no handle to it or its threads,
    and closing the report pipe let it go; (2) while the open finds
    the same creation time, it is read again every 10 ms for up to
    2 s, because
    that reference can be released a little after the close (in the
    measured runs: on the first read, or after one retry about 10 ms
    later); either proof within the 2 s passes, a proof seen only
    after the 2 s refuses, the same creation time still found at the
    end of the 2 s refuses as "the lock", and an unreadable creation
    time or any other failed open still refuses at once. Said
    plainly, if another process holding the launcher lets go during
    the wait, the run can go on only if the service confirms the
    launcher gone within the 2 s, where 0.1.8 refused at the single
    read; otherwise the run is refused. The launcher is still gone
    before the program's resume. In the measured setup, 0.1.8's single read with the
    pipes open would have refused every run. AGENT-PLAN 0.1.29.
  - 0.1.8: 2026-12-08, erratum, owner decision (GC #24510, after
    vettid/vettid-agent#87 and vettid/vettid.org#729 merged): a working
    folder holding only links no longer runs unheld. §3 (c): when the
    listing gives no entry that is not a reparse point, the launcher
    holds a link itself: a name surrogate of a measured class on NTFS
    (symbolic links, junctions, mount points) in the ordinary entries'
    order, at most the first 4,096 of those read, opened as the link and
    never followed, the program's copy with
    `FILE_READ_ATTRIBUTES|SYNCHRONIZE` only; kind `link`, not shown;
    none holdable refuses as before ("in use" or "not openable"); any
    other tag, or a link off NTFS, is never held, so a folder of only
    such refuses, where 0.1.7 ran it unheld. "Only reparse points" is
    no longer a reason for no hold: only an empty or unlistable folder
    runs unheld. Check (1): a `link` become another measured class is
    accepted; a `link` become ordinary (its reparse point removed, or a
    hidden placeholder: the service cannot tell) or of an unmeasured
    class, a `link` not on NTFS by the service's own read, and an
    ordinary entry become a reparse point refuse as "the resume". The interim: a folder of only reparse points refuses
    until an erratum gives the measurements (listed, with pass rules,
    controls and expected results), which the link-holding code waits
    for; the refusal itself may merge first. One 0.1.7 refusal becomes
    a held run after that: a listing stopped at the 65,536 bound with
    only links seen. OneDrive is not changed: no placeholder mode is
    set; measurement (b) finds what the binaries see and goes to the
    owner. From four rounds of blind reviews of vettid/vettid.org#732
    (Opus, Fable, codex-test). AGENT-PLAN 0.1.28.
  - 0.1.7: 2026-12-08, erratum, the lead's call and owner decisions a
    and b (GC #24013, #24113), for the owner's approval (from the blind
    reviews of vettid/vettid-agent#87 and two rounds on
    vettid/vettid.org#729, and the measurements in
    vettid/vettid-agent#88). §3 (c) and (f): the launcher opens `cwd`
    once with a stated mask and sharing and duplicates it into the
    suspended program with `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|SYNCHRONIZE`
    after an `AccessCheck` of those rights with the program's token, so
    the folder stays held through the program's start; the launcher's
    own hold ended at its exit, and a rename let the program start in
    another folder (measured). The folder and every folder above it
    cannot be renamed, moved or deleted while the handle is open. An
    empty folder turned into a junction in place, before the start or
    during the run, is not stopped (measured), so the service checks
    the folder through the held handle before the resume (the service
    cannot open a member folder by path), reads the program's working
    folder after it with an exact compare under one 2 s deadline,
    ending the run on a mismatch, and reads the folder again at the
    run's end. The residual is stated plainly: for the rest of the run
    the program's children and path-based reads may work in the
    junction's target with the run's secret in hand; where the folder's
    list lets the same people add files it adds no new person beyond
    §6's steering residual (a member-made list granting attribute writes
    alone adds that person). A `stdin` secret is written
    only after the check after the resume. The report adds `cwd`'s file
    id and the handle's value. The service's entry on the program's
    process gains `PROCESS_VM_READ` and `PROCESS_DUP_HANDLE`. A failed
    duplicate is "the start"; the checks are "the resume". A match
    after the resume says only where the program was when the service
    looked; a program refused after it started is said to have run.
    Two new texts, approved by the owner (GC #24165; AGENT-PLAN §11).
    The prevention (owner decision a, GC #24192, measured in
    vettid/vettid-agent#89): the launcher holds one entry inside `cwd`
    (`.git` first, then other subfolders, then folders tools rebuild,
    then files; 0.1.8: a link only when no entry that is not one is read), duplicated into the program and
    kept by the service from check (1) to the run's end, so the folder
    cannot be emptied and so cannot become a junction; a folder with
    nothing to hold (empty or not listable; 0.1.8: no longer only reparse points) keeps the checks
    and the residual; a folder with entries none of which can be held
    refuses the run: "the working folder in use" when one or more is
    held open by someone else (owner decision a, GC #24215), "the
    working folder not openable" when none is (owner decision a, GC
    #24385). The loader's
    handle tag does not hold and is not used. §2's step order
    says where the checks run.
  - 0.1.6: 2026-12-01/07, erratum from what the CI probe measured on
    windows-2025 (vettid/vettid-agent#77, each claim with its baseline
    and controls; this path at 1edfce7, Ground Control #22418) and the
    owner's decisions: b on #21814 (a per-run logon lock), b on #21903
    (stop measuring existing tasks; fail secure instead), a on #21985,
    #22106 and #22151 (the residual accepted, every window stated), a
    on #22326 (the launch path changed to `LogonUser` and
    `CreateProcessAsUser`, with a service-set default list), a on
    #22341 (the service granted `SeAssignPrimaryTokenPrivilege`, that
    one only), a on #22440 (the runners denied console sign-in, which
    partly supersedes #15936's console allowance), a on #22441 (the
    1385 reason's wording) and wbl on #23526 (the run folders' and ssh
    keys' lists), with the lead's calls (the launcher gone before the
    program's resume, #22558), and rounds 5b to 5g of #77 (#22492,
    #22556, #22597, #23134, #23209). §2 "A run ends with
    everything it started", on Windows: the service cannot find a
    runner's processes by SID, so **the run's job is the boundary**,
    and **each run's secret, folders, pipes, launcher and program are
    unreachable from other logons** (but for what a run locks with its
    own list under wbl, and the runner-owned key file while it exists:
    below), granting that run's own logon SID,
    never the runner's SID ((0.1.22) one exception, on the folders above
    the run's: below), each list set before or as its object is
    made (decision 6 a's "confirmed gone" is met by the two together,
    but for the residual; §9). **How a run starts:** the service makes
    the job with its UI limits and the output pipes; calls `LogonUser`
    with `LOGON32_LOGON_BATCH` (measured: BATCH, CONSOLE LOGON and
    LOCAL, no INTERACTIVE; a logon SID per run); reads the logon SID
    from the token it holds; makes the desktop and the station entry
    for that logon SID; sets
    the token's default list without the runner's SID and with the
    logon SID (a launcher without that entry dies before `main`, #77
    round 5d, #22556); grants the run folders, `secret/` excepted, and `work/in/`
    read-only; makes the report and secret pipes with protected lists
    naming the logon SID; refuses the run while the runner's hive is
    loaded by another logon (its text owed); writes a durable
    "launcher being created" record; `CreateProcessAsUser` of the
    launcher, with the privilege enabled for that call only,
    suspended, with its process and first-thread lists given at
    creation (with the logon SID; measured as passed) and in its job
    from creation (`PROC_THREAD_ATTRIBUTE_JOB_LIST`, measured, round
    5b item 24); records the launcher's id and creation time; clears
    the record only once the launcher is confirmed in its job, or
    after its end is confirmed; resumes (count 1). Every process creation by the service passes a
    handle list. The launcher locks its token, builds the program's
    restricted token (CONSOLE LOGON deny-only, LOCAL kept, the lead's
    call, to be measured), sets its default and own lists, starts the
    program suspended with its lists given at creation, reads its
    token list back, reports and exits; the service requires exit
    code 0, **closes every handle it holds to the launcher and
    confirms it gone before the program's resume, failing closed**
    (the lead's design, #22558; measured, round 5e at 9395247,
    #22597: the service's own two handles were the only holders,
    after the close every open by the program failed, and one stray
    handle made the run refuse; without the close the program took
    the launcher's unrestricted token, rounds 5b and 5d; said plainly,
    a handle to the launcher held by a process the service does not
    control (0.1.9: until the end of step 9's 2 s) refuses the run),
    matches the
    SID with the token's, checks the job, thread
    and image, grants the secret last by its way (`file` granted last,
    `stdin` written after the resume, `env` over the secret pipe after
    an early match, in the launcher's memory until it exits; the
    runner-owned key file over the secret pipe after the same match,
    written by the launcher before the program exists, so on disk
    before the late checks, refused runs included) and resumes. **Measured on this path:** an earlier logon of the runner
    opened 0 of 10 launcher threads, and no process or thread of it,
    at any time in 8 s of loops around the resume; it was refused
    `THREAD_RESUME` on the program's first thread; the program still
    gives the query-limited open under its probe default list (`OWNER
    RIGHTS` 0x101000; the specified 0x100000 is round 5b item 22).
    **Measured (round 5b item 26):** the launcher's process and first
    thread, and its primary token, are owned by the runner's user SID,
    so the `OWNER RIGHTS` entries apply. **The desktop and station
    entry** grant the run's logon SID, not the runner's SID (round 5b
    item 25: user32 and ole32 start, an earlier logon is refused).
    **What remains, stated plainly:** the member's shared folders; the
    runner's hive while another logon has it loaded (measured, item
    28; only `ERROR_FILE_NOT_FOUND` on both keys counts as not
    loaded, checked before the launcher and again before the
    program's resume, so a run is refused then; a load during a run is
    not covered); the program's
    query-limited open until item 22; what the run itself locks with
    an explicit list, under wbl (below); and with a leaked password a
    batch logon (or a batch task) that reaches nothing else of a
    run's. The ways out are listed with their status, each
    seclogon-era measurement with its commit and to be repeated on
    this path; a service crash during the create leaves the launcher
    in its kill-on-close job, and the restarted service still ends a
    recorded launcher from its record (creation time checked, end
    confirmed), or else the slot stays out of use until the elevated
    sweep. **An
    earlier seclogon design** (`CreateProcessWithLogonW`, the 0.1.3
    path) had two windows, from the launcher's creation until the
    service's lock (0.0–0.6 ms, 915199b) and the launcher's threads
    before its own lock (6 of 6 opened; `MaxLoaderThreads=1` did not
    help); it is replaced by this path. Every list has a limited
    `OWNER RIGHTS` entry with exact masks (why, and what they leave,
    in §2). Every run folder grants the logon SID Modify inherit-only
    and no `DELETE` on itself, with an inherit-only `OWNER RIGHTS`
    0x120000 and an inherit-only `WRITE_DAC` for the run's logon SID
    only (**the owner's choice wbl, Ground Control #23526**; measured,
    round 5f at 6b5cfab, #23134): git, node and Python
    (`tempfile.mkdtemp` included) work; an earlier logon of the runner
    is refused everything that keeps its inherited list, and takes
    what the run locks with an explicit list. **ssh keys (#23526;
    measured, round 5g at 7c06a7d, #23209):** the runner-owned key
    file (design, waiting on a binding field owed to VAULT-MESSAGING):
    for a `file` secret the item's binding marks as an ssh key, the
    launcher writes the key in `key/`, before the program exists,
    owned by the runner's user SID with read for that SID; `key/` is
    closed to the program right after the launcher-gone check; at
    every end the job is terminated, confirmed empty and closed, then
    `key/` is emptied without following a link and the delete
    confirmed; the start pass and the elevated repair remove leftovers
    the same way. `ssh -i` works with such a key (measured with a
    probe program writing it; the launcher's write is design). An
    earlier logon of the runner can read it from the launcher's
    write, before the late checks, until it is deleted, and after a
    service crash until the service starts again. Cleanup never follows a reparse point and
    removes a run folder turned into one; a runtime's private folder
    keeps a slot out of use, with a cleanup pass as the runner named
    as an option (measured to remove them); where the member learns
    these is owed to the owner. Scheduled-task creation and existing
    task files are denied to runners at install; each run gets its own
    temporary folder; the runner's profile is not loaded (`HKCU` is
    `.DEFAULT`, round 5b item 23). **The elevated sweep** enables
    `SeDebugPrivilege`, learns the live jobs from the service,
    identifies a runner's process by its owner and its token's user,
    tests `IsProcessInJob` before ending a candidate, ends and reports
    what is outside every job, holds the slots only for what it cannot
    end or identify, and says what a missing privilege means for the
    owner; its texts are owed. §3: the service holds
    `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege` only
    (LSA grant at install, in the required-privileges list, so a
    missing grant is documented to stop the service's start, and the
    stub's `status` names it from the Event Log; the self-check
    allowing exactly these two; uninstall removing the grant before
    deleting the service;
    0.1.3's reason for rejecting it is restated); the runners get
    `SeBatchLogonRight` (the lead's call) and are denied console, RDP
    and network logon; the README gets a "Batch" counterpart to its
    Interactive-users sentence (wording owed); `lpDesktop` is never
    null, since a null desktop would put the launcher on the service's
    desktop; the sign-in text's 1385 reason is the owner's wording;
    the launch stages, the report and secret pipes, the failure
    handling and the step names (each an existing §11 name, no new
    member text) follow this path; the secondary-logon service is no
    longer used. AGENT-PLAN 0.1.26 updates A3.10b, A3.10c, A5.5, §4.2,
    §4.9 and §11 to match.
  - 0.1.5: 2026-11-22, erratum (VAULT-MESSAGING 0.93.2, AGENT-PLAN
    0.1.21; owner-approved card GC #16477). §6 "Outputs": the reserved
    Windows names are VAULT-MESSAGING §10.11's list, which the note now
    points at instead of "`CON`, `NUL`, `COM1` and the like". This only
    clarifies (the list refuses more than the examples suggested).
    Related versions brought up to date (AGENT-PLAN 0.1.21,
    VAULT-MESSAGING 0.93.2, AGENT-LINUX-RUNTIME 0.1.2).
  - 0.1.4: 2026-11-22 (card #16224; owner a, GC #16214). §5: on Linux a
    member with password-less `sudo` is now refused (`member_is_admin`,
    AGENT-LINUX-RUNTIME §11), rather than only left without the
    elevation's protection. Nothing else changes
  - 0.1.3: 2026-11-21, erratum with AGENT-PLAN 0.1.19, the owner's
    decision (GC #15936), with the facts measured by the CI probe on
    windows-2025 (vettid/vettid-agent#53 at 1842446). §3: the
    connector's account on Windows is always the virtual service
    account; the local-user fallback is removed. The service's
    required-privileges list is cut to `SeChangeNotifyPrivilege` only,
    with no LSA grant (route A, granting `SeAssignPrimaryTokenPrivilege`,
    is rejected: that privilege alone is widely treated as enough to
    reach SYSTEM), and the service refuses to run if its token holds any
    other privilege. Runs start through the secondary-logon service
    (`CreateProcessWithLogonW`). The runner accounts are allowed console
    interactive logon and denied RDP and network logon, with no batch
    logon right. The plain statements about Interactive users, a leaked
    runner password and the logon audit are added. **Fix round after two
    blind reviews (the lead's calls):** runs start in two stages (the
    service starts a launcher with `CreateProcessWithLogonW`; the
    launcher, as the runner, builds a restricted token and starts the
    program with `CreateProcessAsUser`, in the same job); a per-run
    desktop in place of a claimed per-run window station; INTERACTIVE and
    the leaked-password statement made accurate; the runners' rights,
    password and lockout stated; the service's self-check also refuses
    membership in Administrators or any group beyond the defaults;
    handles are non-inheritable; unmeasured claims (type 2 audits, `STARTF_USESTDHANDLES`, breakaway,
    the errno mapping, the client SKUs) are documented.
    **Measured by vettid/vettid-agent#57 (68794ee, windows-2025, all
    asserted):** each run gets its own desktop in the service's window
    station (a window station cannot be created), with the runner's
    entry of 0x20060, never 0xF037F; the job's UI limits are mandatory,
    and so is the job; the launcher starts with `CREATE_NO_WINDOW`,
    locks its own token and process (required: without the lock the
    program copies a token with INTERACTIVE enabled, even from an exited
    launcher), starts the program suspended and `DETACHED_PROCESS`,
    reports its ids and exits, and the service resumes the program only
    when the job holds only the program and its image is the pinned
    file; DCOM classes whose launch permission grants Authenticated
    Users, Everyone or Users pass the launch check (treat as launchable); git, node, npm, ssh and
    python run; errors 1385, 1907 and 1058. Gaps: window messages on the
    run's desktop are untried, and the holder of the dead launcher's
    object is unknown. **Second review round (two more blind reviewers, NOT READY; the lead's calls marked):** the launcher's token is INTERACTIVE enabled, LOCAL absent and BATCH absent (measured, vettid/vettid-agent#57); the service's pipes reaching the program through `STARTF_USESTDHANDLES`, the launcher's conhost gap, its requirement and the report channel (all measured, below); failure handling with a NEW §11 text (the lead's call); the DCOM wording (the launch check passes, treat as launchable); the launcher builds its token before the lock; the deny re-check by the elevated `status`; the per-run desktop's access list; the service's own image read decides and the launcher's is a pre-check; one kill-on-close job per run; the inferred TOKEN_QUERY read and the documented sign-in log are marked as not measured. Nothing else changes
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
    after the launcher exits. (3) Report pipe (tightened, the lead's
    call): a random name of at least 48 bits, first instance, one
    instance, remote clients rejected; its access list gives the service
    and that runner only, the runner write-only (no
    `FILE_CREATE_PIPE_INSTANCE`, 0x4); the service checks
    `GetNamedPipeClientProcessId` against the launcher's id; the launcher
    opens it with `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`; it
    carries the `cwd` final path, whether it is listable, the lock's
    result, and the program's process and thread ids (measured); another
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
  - 0.1.2: 2026-11-21, erratum with AGENT-PLAN 0.1.16. §4: an elevated
    administrator or root is also admitted to the channel, only for
    `pair`, `forget` and `status` (the lead's call). §3 "Keys at rest":
    Linux without a TPM 2.0 only with `--no-tpm` (the owner's c, GC
    #15786). §3 "The operator's flags" and §6 "The pin": in this mode
    every program, pinned or not, must be in an administrator-only
    folder (the owner's a, GC #15787). Nothing else changes
  - 0.1.1: 2026-11-05, with AGENT-PLAN 0.1.11 (A5.4). §5: the elevated
    commands' absolute path per platform (macOS: inside the app, a path
    with a space). §4: on macOS the socket's parent is a persistent
    root-owned folder, since launchd's `Sockets` doesn't create parents
    and `/var/run` is cleared at boot. No decision changes
  - 0.1.0: first draft, 2026-11-05. Owner decision of 2026-11-05
    (thread 01M6PDSRYVSZW19F68VE55KWSA): option c, the connector
    runs in an account of its own before runs and proxies ship, as the
    default, with a stub in the agent's account
---

# The agent connector in its own account (design note)

## 1. Why

An agent that runs under the same operating-system account as the
connector can, while a run lasts, open the run's `file` secret, read
the program's environment and memory, and attach to it. The same holds
for a proxy's value in the connector's memory. No check inside the
connector can stop this, since the system treats them as one user
(AGENT-PLAN 0.1.10 §4.9, "A separate account is the only full
protection"). Today the MCP client starts the connector as its own
child (AG1a), so the two always share an account.

**Owner decision of 2026-11-05 (option c, as the default).** The
connector, and the programs it runs, run under accounts of their own.
In the agent's account there is only a stub. Runs and proxies ship only
in this mode.

## 2. The shape: three accounts

```
 member's account          connector account (per pairing)       runner account (per pairing)
 ┌────────────┐  stdio ┌──────┐  channel  ┌───────────────────┐ starts ┌─────────────────────┐
 │ MCP client │ ─────► │ stub │ ────────► │ connector service │ ─────► │ a run's program      │
 │ (agent)    │        └──────┘ (checked) │ keys, state, the  │        │ (its secret only)    │
 └────────────┘                           │ vault session,    │        └─────────────────────┘
                                          │ proxies           │ ──► relay ──► vault
                                          └───────────────────┘
```

- **The stub** is `vettid-agent mcp`, as the MCP client starts it
  today. It holds no keys, no state and no values. It passes MCP
  messages between its standard input and output and the local channel,
  unchanged, and exits when the client closes it.
- **The connector service** is the connector as built (pairing, the
  vault session, LEASH, the tools, proxies), in its own account,
  started by the system. It holds the state file. It reaches the
  vault's relay as today.
- **The runner account.** A run's program is chosen by the agent and
  steered by its arguments, so it must not run where the keys are: as
  the connector's account it could read the state file and unwrap it,
  open the connector and read every other run's secret and every
  proxy's value, or change the profile later runs use. So programs run
  under runner accounts that can read none of the connector's state,
  profile or process. Two runs may overlap (AGENT-PLAN §4.9: at most
  2), and a run must not reach another's secret either, so each
  pairing has two runner accounts, one per run slot (question 6). A
  slot's account runs one run at a time. Its profile is never loaded
  (§3): each run gets fresh folders of its own for `HOME` or
  `USERPROFILE`, `APPDATA` and the temporary folders, removed when the
  run ends, so nothing one run leaves steers the next. The
  connector starts each run as a free slot's account (below) and gives
  it only that run's secret.
- **A run ends with everything it started.** A slot's account is used
  again, so a process left over from one run (`setsid nohup`, a
  scheduled task) could read the next run's secret or attach to it.
  When a run ends, the slot is not used again until every process of
  its account is gone: on Linux each run is its own cgroup (the run
  helper's service with `Delegate=yes`), killed as a whole; on macOS
  every process of the runner uid is killed and the kill confirmed.
  Then the runner's files in `/tmp`, `/var/tmp` and `/dev/shm` are
  removed. **On Windows (0.1.6) two things together meet this, with a
  residual the owner accepted, stated in full below: the run's job,
  and a lock on the run's own logon.**
  - **The job is the boundary for what the service can see.** Every
    process of the run is in its kill-on-close job, which refuses
    breakaway (measured). At the run's end the service terminates the
    job, confirms it has no active process, then closes it; the slot is
    used again only then. The service cannot find a runner's processes
    by SID: it can list them, but it is refused their tokens (measured
    by vettid/vettid-agent#77).
  - **The per-run logon lock (owner's decision b, Ground Control
    #21814)** is a second barrier, against a process of the runner
    that has left a job. Each run is a logon of its own, made by the
    service with `LogonUser` (owner's a on #22326), and each logon has
    its own logon SID (measured: two logons, two SIDs,
    vettid/vettid-agent#77 at 1edfce7, Ground Control #22418; earlier,
    three logons through seclogon, three SIDs). The run's secret, its
    folders, its pipes, the launcher and the program grant **that
    logon SID**, never the runner's SID, and every list is set before
    or as its object is made, never added after it (a lock added after
    start is not relied on: measured in 0.1.6's earlier rounds, a
    process of another logon could then rewrite the program's access
    list and open most of its threads).
    (0.1.22) **One exception:** while git transfers are on, each slot's
    runner has an entry for its SID, read attributes only (0x80) and not
    inherited, on `runs` and on its own `runs\<k>`, the folders above
    the run's folders, because git reads the attributes of every folder
    above its repository (AGENT-PLAN §4.9 "The folders' access"). The
    entry lasts between runs, so a process of the runner that has left a
    job can read those two folders' attributes, and nothing in them.
  - **How a run starts (0.1.6, owner's a on #22326 and #22341).**
    Labels: "measured" is #77 at 1edfce7 (#22418) unless another
    commit is named; "self-reported" is the launcher's own reads;
    the rest is design, measured in #77 before anything is built.
    The service holds one privilege beyond `SeChangeNotifyPrivilege`,
    `SeAssignPrimaryTokenPrivilege` (§3), and, in this order:
    1. makes the run's kill-on-close job with its UI limits and the
       output pipes (§3); the per-run desktop and the station entry
       grant the run's logon SID, so they are made right after step 3,
       still before any process of the run exists;
    2. calls `LogonUser` with the slot's runner and its password,
       `LOGON32_LOGON_BATCH` (the runners hold `SeBatchLogonRight`,
       §3). Measured: the token's logon groups are BATCH, CONSOLE
       LOGON and LOCAL, with no INTERACTIVE; an interactive logon also
       works and a service logon is refused; batch is used, so that
       no token of a run carries INTERACTIVE. No profile is loaded
       (below, "What a run can leave");
    3. reads the run's logon SID **from the token it holds** (its
       groups; exactly one `S-1-5-5-x-y` entry). The earlier source,
       the launcher's as-created security descriptor, belonged to the
       seclogon path, where the service could not open the token; it
       is no longer needed;
    4. sets that token's default access list, before any process
       exists on it, to
       `D:(A;;GA;;;<logon SID>)(A;;GA;;;SY)(A;;0x121001;;;<service>)(A;;0x100000;;;OW)`:
       no entry for the runner's SID. Measured: it reads back before
       the create exactly as set, with no user SID, and the launcher's
       loader threads at `main` carry it (self-reported); with it, an
       earlier logon of the runner opened none of the launcher's
       threads (#77 at 1edfce7, #22418). **The logon SID's entry must
       stay** (#77 round 5d at c51ed1f, Ground Control #22556): a
       launcher whose default list leaves it out dies before `main`
       (exit 0xc0000142, no output); one with no logon SID entry on its
       default, process and first-thread lists never runs (round 5b at
       54cab57, #22492). The entry means every thread the launcher
       makes after the first grants the logon SID, which the program
       holds too, so the launcher must be gone before the program runs
       (step 9; the lead's design, #22558);
    5. grants the logon SID on the run folders, with propagation to
       anything already in them (the inputs in `work/in/`), makes, for
       the runner-owned key file, the run's empty `key/` folder with its
       own list (below, "Files a run creates"), and makes
       the report pipe and, for an `env` secret or the runner-owned
       key file, the secret pipe, each
       created with a protected list that names the logon SID, never
       the runner's SID (§3 (f)). **Not `secret/`:** it and its file
       get no entry for the logon SID until the last step below;
    6. checks that the runner's registry hive is not loaded
       (`HKU\<runner SID>` and `HKU\<runner SID>_Classes`; below, "What
       a run can leave"): **only `ERROR_FILE_NOT_FOUND` on opening both
       keys counts as not loaded** (design: the not-loaded result is
       not measured); any other result refuses the run (a loaded hive
       answers `ERROR_ACCESS_DENIED` to the service, measured, #77
       round 5b item 28). **The hive checks** are three,
       each with this rule: this one, before the launcher is created;
       for an `env` secret or the runner-owned key file, one just
       before the value is written to the secret pipe; and the last,
       just before the program's resume, after the thread, job and
       image checks and before the `file` grant. Then it writes a durable
       record, "launcher being created, slot N", to its state; enables
       `SeAssignPrimaryTokenPrivilege` for this one call only (and
       disables it after); then calls `CreateProcessAsUser` with that
       token:
       the launcher, **suspended**, on the run's desktop, with
       `lpCurrentDirectory` its own administrator-only folder (never a
       run folder), the environment the service builds (§3), and its
       access lists **given at creation**: the process's in
       `lpProcessAttributes`,
       `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x121001;;;<service>)(A;;0x100000;;;OW)`,
       and the first thread's in `lpThreadAttributes`,
       `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x100802;;;<service>)(A;;0x100800;;;OW)`,
       and `PROC_THREAD_ATTRIBUTE_JOB_LIST` naming the run's job, so
       the launcher is in its job from creation (measured: in the job
       before the resume; JOB_LIST is accepted with a batch token and a
       suspended create, round 5b, #22492 item 24). Measured: both
       lists read back as passed, the launcher's suspend count was 1,
       and an earlier logon of the runner was refused every open of
       the launcher's process and threads at every stage. **Said
       plainly:** both lists, and the default list of step 4, grant the
       logon SID, which the program holds too. While the launcher
       exists, a running program could open its process, its token
       (unrestricted) and its threads, and take that token through
       `NtImpersonateThread` (measured on these lists, round 5b,
       #22492 item 17; removing the logon SID from the process list
       or the first-thread list alone does not close it, round 5d,
       #22556). So the program is never resumed while the launcher
       exists (step 9). Neither SDDL names an owner; the launcher's
       process and first thread are owned by **the runner's user SID**
       (measured, round 5b item 26). Right after `CreateProcessAsUser`
       returns, the service writes the launcher's process id and
       creation time into the record;
    7. checks that the launcher is in its job (`IsProcessInJob`). It
       clears the record **only** after that check succeeded, or, if
       it fails, after it has ended the suspended launcher through the
       handle the create returned and confirmed the end by a wait on
       that handle; otherwise the record stays and the slot is out of
       use. It closes its handle to the token;
    8. resumes the launcher and checks that `ResumeThread` returned 1
       (any other count refuses the run as "the resume");
    9. **makes sure the launcher is gone before the program's resume**
       (the lead's design, #22558; measured, #77 round 5e at 9395247,
       Ground Control #22597). After the launcher's report it waits for
       the launcher's exit and reads its exit code through the handle
       the create returned (0 required); then it **closes every handle
       it holds to the launcher's process and threads, and (0.1.9) the server ends of the report pipe and, while open, the
       secret pipe** (not the program's standard input or output, which the run
       still needs; a named pipe's server end keeps a reference to its
       client's process, measured below), and checks
       that the launcher is gone: an open of its process id for
       `SYNCHRONIZE|PROCESS_QUERY_LIMITED_INFORMATION` (the second, to
       read a creation time; this mask is design: round 5e's check
       opened for `SYNCHRONIZE`) must fail with `ERROR_INVALID_PARAMETER`,
       or open a process whose creation time differs from the one the
       service read at step 6, right after the create, and wrote into
       the record. **(0.1.9) While the open finds the same creation
       time, the service reads again every 10 ms for up to 2 s**: a
       pass (either result above) within the 2 s goes on; a pass seen
       only after the 2 s refuses. **Any other result refuses the run as
       "the lock"**: the same creation time at the end of the 2 s, a
       creation time that cannot be read, or an open that fails any
       other way (access denied included), these last two at once,
       without a second read; the program is never resumed (the job
       ends it). The time the check took is kept with the run. The
       2 s bound what is accepted; the refusal itself may come a few
       ms after the 2 s (measured: 2.002 to 2.008 s). **Said plainly:**
       a process the service does not control that holds a handle to
       the launcher (an administrator's tool, an antivirus scanner)
       through the 2 s keeps it there, and the run is refused: a
       refused run, never a resumed program with the launcher
       reachable. If such a process lets go during the wait, the run
       can go on only if the service confirms the launcher gone within
       the 2 s; otherwise the run is refused. Measured: before
       the close, a system-wide handle sweep (about 50,000 handles,
       with `SeDebugPrivilege`) found exactly two holders, the
       service's own process and thread handles, and not the job,
       csrss, conhost, the station, the desktop or the program; after
       the close it found none, the check read "gone" at once and
       again before the program's tries, and every open by the
       resumed program of the launcher's process id, its token, its
       thread ids and `NtImpersonateThread` failed ("the parameter is
       incorrect"). With the service still holding its handles (s1,
       round 5d), the program opened the exited launcher's process and
       token and impersonated through the held thread. A test hook that
       keeps one `SYNCHRONIZE` handle open makes the check read "still
       there", and the run is refused without the program's resume
       (s3, measured). **Measured again with the service's start of a
       run (0.1.9, vettid/vettid-agent#90, windows-2025):** with the
       report pipe's server end still open, the exited launcher stayed
       openable by its id with its creation time, though a system-wide
       sweep with `SeDebugPrivilege` found no handle to it or its
       threads and its first thread was gone; closing the service's run
       objects one at a time showed that closing the report pipe let
       it go. With the pipes closed first, the check passed on the
       first read, or after one retry about 10 ms later, in the
       measured runs, and
       the held-handle test hook still refuses as "the lock" after the
       2 s, with the program never run. Every check of the program
       below comes after this one. **Right after it**, for the runner-owned key file, the
       service makes the `key/` entry removal ("Files a run creates",
       below); a failure refuses the run as "an access list".

    Every process creation by the service, in either slot, passes a
    `PROC_THREAD_ATTRIBUTE_HANDLE_LIST`, so a create in the other slot
    cannot inherit this run's inheritable stdio duplicates.

    The launcher (§3 (f)) builds the program's restricted token, sets
    its default and own lists, starts the program suspended with its
    process and first-thread lists given at creation, reports, with
    the logon SID it reads from its own token, and exits. The service
    then reads the launcher's exit code (0 required), closes its
    launcher handles and the report and secret pipes and confirms the
    launcher gone (step 9), makes the
    `key/` entry removal for the runner-owned key file, checks that the
    reported SID equals the one it read from the token, that the job
    holds exactly the program, and the program's thread and image,
    runs the last hive check (step 6), checks the working folder
    again through the held handle (0.1.7, §3 (c)), grants the secret
    **last**, by its way, and resumes the program; then it reads the
    program's working folder once the loader has set it, and ends the
    run on a mismatch or a failed read (§3 (c)); a match says only
    where the program was when the service looked.
    **The secret, by the way it is used:**
    - **`file`:** the service adds the SID's entry to `secret/` and
      its file **as the last step before its `ResumeThread`** (or
      writes the file then); the launcher never needs it;
    - **`stdin`:** the service writes the program's standard input
      only **after** the program's resume and (0.1.7) the
      working-folder check after it (§3 (c)); the launcher never needs
      it;
    - **the runner-owned key file** (Windows, for a `file` secret the
      item's binding marks as an ssh key; below, "Files a run
      creates"): as for `env`, the value reaches the launcher over the
      secret pipe only after the early report and the SID match, and
      the launcher writes the file in `key/` before the program
      exists. **Said plainly:** unlike `file`, which is granted last,
      this key is on disk from the launcher's write, **before** the
      launcher-gone check (step 9), the `key/` entry removal and the
      late checks (the SID match, the thread, job and image checks and
      the last hive check), so a run refused at one of them had its key
      on disk too, until the delete at its end;
    - **`env`:** the program's environment is fixed at
      `CreateProcessAsUser`, so here the launcher holds the value. The
      launcher reports its logon SID and the results of its steps so
      far and waits; the service sends the value over the secret pipe
      only if that early report shows every step succeeded, the SID
      matched and the hive check before the pipe write passed, then
      closes the pipe, before the program's resume; the
      launcher builds the program's environment block, starts the
      program and wipes its copy. **Said plainly:** the value is in
      the launcher's memory from then until the launcher exits. No
      process outside the run can open the launcher (measured for an
      earlier logon, below). The program could, through the logon SID
      the launcher's lists grant, but it stays suspended until the
      launcher is gone (step 9), and once gone the launcher, and the
      value in its memory, cannot be opened (measured, round 5e).

    A failed `LogonUser`, a token whose groups do not hold exactly one
    `S-1-5-5-x-y` entry, a failed default list, grant or pipe, a failed
    `CreateProcessAsUser` (which carries the launcher's lists, so a
    launcher whose lists cannot be set is not created), the in-job
    check failing (`IsProcessInJob` after a `PROC_THREAD_ATTRIBUTE_JOB_LIST`
    create), and a reported SID that differs from the token's each
    refuse the run with AGENT-PLAN §11's "The program could not be
    started safely (<step>)." (the step names of §3's failure
    handling), or, for the sign-in, §11's sign-in text (a loaded
    runner hive refuses the run too; its member and `status` text is
    owed to the owner, none written here); on a mismatch
    the service removes the grants it made and terminates the job, confirms it empty and closes it (if a
    grant's removal fails, the slot's cleanup removes the folders; the
    slot stays out of use if that fails).
  - **The launcher and the program, measured on this path** (#22418):
    an earlier logon of the same runner, opening the launcher in a
    loop from 8.9 ms before its resume for 8 s, which covered the
    launcher's own token lock (1,123 loops): **0 of 10 launcher
    threads opened for `THREAD_SET_CONTEXT` or
    `WRITE_DAC|READ_CONTROL`, at any time**; every open of the
    launcher's process and threads refused at every stage; on the
    program, `THREAD_RESUME` on its first thread refused (the service's
    resume then saw a suspend count of 1). The same harness against
    the seclogon path opened 6 of 6 of the launcher's loader threads,
    and `MaxLoaderThreads=1` did not change that (6 still opened). The
    launcher's threads made by the loader and the Go runtime carry the
    token's default list from their creation (self-reported, at
    `main`), with no user SID. **Not yet closed, measured:** the
    program's process still gives any logon of the runner the
    query-limited open, under the default list the probe gave it
    (`OWNER RIGHTS` 0x101000); the specified 0x100000 (§3 (c))
    removes it (design; #77 round 5b item 22). `OpenProcessToken` on
    the program was refused (measured, 915199b); under the specified
    program token list, `OWNER RIGHTS` 0x8 would let a logon of the
    runner that holds a process handle open the token for
    `TOKEN_QUERY` (information only; re-measured with item 22).
  - **Why every list has a limited `OWNER RIGHTS` entry:** without
    one, the runner, as the object's owner, keeps
    `READ_CONTROL|WRITE_DAC` and can rewrite the list (measured on the
    program, Ground Control #21887). Where the object's owner is not
    the runner, the entry has no effect and is harmless; the launcher's
    process, threads and token are owned by the runner (measured, #77
    round 5b item 26), so it applies there. What the masks leave is
    information only, as a file's `READ_CONTROL` is (below): 0x100000
    is `SYNCHRONIZE`; 0x100800 on a thread adds
    `THREAD_QUERY_LIMITED_INFORMATION`, and an `OpenThreadToken`
    through it meets the impersonation token's own list (neither the
    launcher nor the service impersonates; a token the program
    impersonates carries the program's default list, which gives
    another logon nothing). In particular no `THREAD_RESUME`,
    `THREAD_SUSPEND_RESUME`, `THREAD_SET_CONTEXT` or `WRITE_DAC`.
  - **What the logon lock does not cover (said plainly; the owner
    accepted a residual, decisions a on Ground Control #21985, #22106
    and #22151, and chose this path to narrow it, #22326 a and #22341
    a).** The seclogon path of 0.1.6's earlier rounds left two windows
    in which a process of the runner already outside a job could open
    the next launcher and keep the handle: from the launcher's creation
    until the service's lock (measured 0.0–0.6 ms from the create's
    return at 915199b) and the launcher's threads made between its
    resume and its own thread lock (6 of 6 opened, above). On this
    path both are gone: the lists are given at creation and every open
    was refused (measured, above). What such a process can still
    reach:
    - **what the run itself locks with an explicit, protected access
      list, under wbl** (the owner's choice, #23526; "Files a run
      creates", below): Python's `tempfile.mkdtemp` folders, files and
      folders the program creates with its own list, and the ssh key
      while it exists. A protected list drops the inherited `OWNER
      RIGHTS` entry, so such a process, holding the runner's user SID,
      opens these as their owner (`READ_CONTROL|WRITE_DAC`), rewrites
      their lists and reads them (measured, #77 rounds 5f and 5g);
    - not the run's desktop or station entry, and so not the run's
      windows: both grant the run's logon SID (§3; measured, #77 round
      5b item 25);
    - not the report pipe or the secret pipe: they name the logon SID
      only (design);
    - files in the member's shared folders (§6), which grant the
      runners' SIDs;
    - the program's process, query-limited, until #77 round 5b item
      22 (above);
    - **the runner's registry hive, if another logon has loaded it:**
      a logon that loads the runner's profile (a task as the runner,
      or an administrator) loads `HKU\<runner SID>` and its
      `_Classes`; while it is loaded, a run's `HKCU` resolves to it,
      and per-user COM registrations or Python paths planted there
      load code into the program (the redirection measured, #77 round
      5b item 28; the planted code inferred). **Fail secure:** the
      service runs the hive checks of step 6 (before the launcher is
      created; before the secret-pipe write, for an `env` secret or the
      runner-owned key file; and the last, just before the program's
      resume), and refuses the run at any of them (the text is owed).
      **Said plainly:** a hive loaded after the first check is caught by
      a later one, but the launcher has already run with it as its
      `HKCU` (it reads no setting of its own there; what
      Windows loads for it through `HKCU` is not examined), and the run
      is then refused, its program never resumed; the check before the
      pipe write keeps the value from a launcher started that way, if
      the hive was loaded before that check. One loaded between the
      pipe write and the last check is caught by the last check, but
      the launcher held the value while it ran with that hive (said
      plainly; the run is refused and the program never resumed). A
      hive loaded after the last check, during the run, is not
      covered;
    - with a leaked password: console, RDP, network and `runas`
      sign-in are refused (§3, the owner's a on #22440); a batch logon
      remains (directly, or a batch or S4U task registered as the
      runner), a new logon with a new logon SID, which reaches nothing
      of a run's beyond the items above and what any standard local
      account reaches.

    Anything else tried is measured closed. **The ways out of a job,
    and what closes each** (the first four measured on the seclogon
    path, to be repeated on this path in #77):
    - the kill-on-close job's breakaway: closed (measured, #77 at
      2a614e3, GC #21721);
    - WMI and seclogon from a run: closed (measured, #77 at d0da25d
      and fa3c14b, under the program's restricted token and the
      launcher's token of that time; below);
    - BITS and COM activation from a run: refused where tried
      (measured, #77 at fa3c14b and 06f4230; the kinds tried and the
      tokens below); §3's caveat stands: a COM class whose launch
      permission grants Authenticated Users, Everyone or Users is
      treated as launchable;
    - scheduled tasks: creation closed (measured, #77 at eb2e9ca);
      changes to existing task files closed by design, **not
      measured** (owner's b on #21903);
    - a leaked runner password: **not closed** by the job; console,
      RDP, network and `runas` sign-in are refused (#22440 a and the
      denies of §3); a batch logon, and a batch or S4U task registered
      as the runner, remain; it rests on the password staying under
      the connector's protection (§3); what such a logon reaches is
      the list above (task creation from a run stays closed by the
      deny entry; re-measured with the batch right granted, #77);
    - **a service crash during a launcher's create:** with
      `PROC_THREAD_ATTRIBUTE_JOB_LIST` (step 6) the launcher is in its
      kill-on-close job from creation, so there is no moment outside a
      job, and the service's end closes the job, which ends it
      (inferred from the job's kill-on-close; the crash itself not
      measured). The record stays as a belt. The durable record of step 6, with the
      launcher's process id and creation time written right after the
      create returns, keeps that slot out of use. **After a restart
      the service itself ends a recorded launcher that is still
      alive:** it opens the id through its own entry (0x121001, which
      holds `PROCESS_TERMINATE`), checks that the creation time
      matches the record, ends it, confirms the end by a wait on the
      handle, and only then clears the record. **"Already gone"**
      follows step 9's rule for this open (its mask
      `SYNCHRONIZE|PROCESS_QUERY_LIMITED_INFORMATION|PROCESS_TERMINATE`,
      0x101001 within the service's entry): the open fails with
      `ERROR_INVALID_PARAMETER`, or opens a process with another
      creation time; then the record is cleared without an end. Any
      other result keeps the slot out of use; if the end is not
      confirmed (or the record has no id: a crash before the create
      returned), the slot stays out of use until the elevated sweep
      (below) has ended the slot's runner processes outside every job
      and cleared the record (design, to be measured in #77). This
      does not rely on the launcher's object owner;
    - a route not listed here: not known; one that exists reaches the
      items above for that runner, and nothing else of a run's, until
      the elevated `status` finds and ends the process (below).

    The other designs, a fresh runner account per run made by a
    privileged helper, or one slot with an administrator's check
    before each reuse, were not chosen (#21985, #22106).
  - **Files a run creates are bound to its logon too (0.1.6):** a file
    the program creates is owned by the runner, and an owner may
    rewrite a file's access list. Measured (vettid/vettid-agent#77 at
    06f4230, and again at 915199b with the folder's logon SID read by
    the service): in a folder with no `OWNER RIGHTS` entry, an earlier
    logon of the same runner was refused a plain read of the run's
    file, but opened it as owner for `WRITE_DAC`, rewrote its access
    list and read it; with an inherited `OWNER RIGHTS` entry of
    0x120000 on the folder the same open was refused, and so it was in
    a subfolder that inherited the entry; the program made, reopened,
    wrote, read and deleted its own file there, and the service
    removed the subtree. **So every folder the service makes for a
    run**, `work/` (the default `cwd`) and `work/out/`, `tmp/` (the
    temporary folder), `HOME` or `USERPROFILE`, `APPDATA` and
    `LOCALAPPDATA`, is owned by the service, with a protected access
    list of: SYSTEM, Administrators and the service, full control,
    inherited by files and subfolders; **that run's logon SID**,
    Modify (0x1301bf; no `WRITE_DAC` or `WRITE_OWNER`), inherit-only,
    so it applies to what is inside the folder, and on the folder
    itself list, add file, add subfolder, read and traverse, without
    `DELETE` (0x1200af), so the program cannot rename a run folder out
    of cleanup's reach (measured: the runner could neither rename nor
    remove `work/` or `tmp/`, #77 round 5d at c51ed1f, #22556); never
    the runner's SID; an inherit-only `OWNER RIGHTS` entry of 0x120000
    (READ_CONTROL and SYNCHRONIZE), so whatever the run creates there
    **with inherited security** gives its owner no `WRITE_DAC` or
    `WRITE_OWNER`; and an inherit-only `WRITE_DAC` entry for **that
    run's logon SID only**, which gives back to this run the right the
    `OWNER RIGHTS` entry takes from every logon of the runner (**the
    owner's choice wbl, Ground Control #23526**). As SDDL:
    `D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;<service>)(A;;0x1200af;;;<logon SID>)(A;OICIIO;0x1301bf;;;<logon SID>)(A;OICIIO;0x120000;;;OW)(A;OICIIO;WD;;;<logon SID>)`
    (measured as this list, #77 round 5f at 6b5cfab, #23134). The
    service sets these lists before the launcher is created (step 5),
    with the SID read from the token. **What an earlier logon of the
    runner can still reach under wbl (said plainly; measured, round
    5f):** it is refused, as owner and otherwise, on everything in the
    run folders that keeps its inherited list (`.gitconfig`, a
    repository and all of `.git`, files Python writes); it **takes**
    what the run itself gives an explicit, protected list, because a
    protected list drops the inherited `OWNER RIGHTS` entry and the
    owner's implicit `READ_CONTROL|WRITE_DAC` comes back on that
    object: Python's `tempfile.mkdtemp` folders, files and folders a
    program creates with its own access list, and the ssh key (below).
    The alternatives measured and not chosen (round 5e at 9395247,
    #22597; round 5f): `OWNER RIGHTS` on files and folders without the
    `WRITE_DAC` entry (wb) closes everything to an earlier logon but
    breaks Python's `mkdtemp` and every create with an explicit list,
    ssh keys included; `OWNER RIGHTS` on subfolders only (wbb), or none
    (wbn), leaves every file the run makes open to an earlier logon.
    The program's token owner cannot be the logon SID instead
    (`TokenOwner` refused, error 1307, round 5e), so the owner of what
    a run makes is the runner's user SID, shared by its logons. Such a
    logon can come only from a leaked runner password, or from an
    earlier run's process that escaped its job, which the elevated
    sweep finds and ends (§3). **`work/in/`** has its own protected
    list, like `secret/`: SYSTEM, Administrators and the service, and
    that run's logon SID with read and execute only, inherited by
    files and subfolders; it is set in step 5 with the logon SID's
    read-only entry and propagates to the inputs already written
    there, so they are read-only to the program (§6).
    **Tool runs under these lists were measured** (#77 round 5f at
    6b5cfab, #23134): git (a commit included), node, Python 3.12 and
    3.13 (`tempfile.mkdtemp` included), and creates of a folder and a
    file with an explicit access list, all work. **ssh keys (the
    owner's choice wbl, #23526; measured, round 5g at 7c06a7d, green on
    all three systems, #23209):** OpenSSH (System32) accepts a key only
    when it is owned by the user, SYSTEM or Administrators and grants
    no one else, so it refuses a key owned by the service, and one
    that grants read only to the logon SID ("bad permissions" from
    `ssh-keygen -y`, "Permission denied (publickey)" from `ssh -i`).
    So for ssh, **the runner-owned key file** (on Windows only): **the
    launcher writes the key, before the program exists**, with the
    protected list `D:P(A;;FR;;;<runner SID>)`, so its owner is the
    runner's user SID; `ssh-keygen -y` and `ssh -i` then exit 0
    (measured with a probe program writing the file, round 5g; the
    launcher's write, `key/` and the deletes below are design, not
    measured, and the way waits on the binding field owed below: until
    it exists, no run takes this way, and `ssh -i` with a vault key does
    not work on Windows).
    - **Which secrets take this way:** the item's binding decides,
      never the agent's request. A binding field that marks a `file`
      secret as an ssh key is owed to VAULT-MESSAGING §10.11 (the
      owner's; none written here). Until it exists, every `file`
      secret is written by the service as above, and OpenSSH refuses
      it for `ssh -i` (said plainly).
    - **How the value reaches the launcher:** as for an `env` secret
      (§3 (d)): the secret pipe, the launcher's early report and the
      SID match first, one write, the pipe closed. The launcher writes
      the file with `CREATE_NEW` (an existing file fails the write) in
      the run's `key/` folder, and wipes its copy; the program gets
      only the path (`name` and `{secret_file}`, as for `file`). The
      key is never placed in `work/out/` by the service or the
      launcher; one the program moves or copies there, or anywhere in
      the run's folders, falls to the run folders' cleanup. A failed
      write refuses the run as "the start".
    - **`key/`:** beside the run's `work/`, `tmp/` and `secret/`, under
      the service's state folder (§3), made empty by the service for
      each run that takes this way (§2 step 5) and removed with the
      run's folders at its end, owned by the service, with the
      protected list
      `D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;<service>)(A;;0x100022;;;<logon SID>)`:
      SYSTEM, Administrators and the service full control, and that
      run's logon SID 0x100022 (`FILE_ADD_FILE`, `FILE_TRAVERSE` and
      `SYNCHRONIZE`) on the folder itself, inherited by nothing. The
      service makes `key/` (0.1.10) with `NtCreateFile` and
      `FILE_CREATE`, `FILE_DIRECTORY_FILE` and `FILE_OPEN_REPARSE_POINT`,
      relative to its handle on the slot's folder (the folder holding
      the run's folders, `work/`, `tmp/`, `secret/`, `key/` and the
      others this section names, under the service's state folder, opened without following a link, checked
      to be a folder owned by the service with its list, and held while
      the slot is in use; its parents are the state folder's, which an
      administrator provisions); the create fails if anything is at
      that path and never follows a link; that failure is `key/`'s creation
      failing ("an access list"), and the slot stays out of use until
      the start pass or the elevated repair has removed what is there.
      The service gives the launcher the key file's full path on its
      command line (a random name in `key/`), and the launcher writes
      exactly that path. **The `key/` entry removal: right after the
      launcher-gone check (§2 step 9), before any other late check and
      before the program's resume,** the service opens `key/` with
      `FILE_OPEN_REPARSE_POINT` and (0.1.10) without backup semantics
      (no `FILE_FLAG_BACKUP_SEMANTICS` or `FILE_OPEN_FOR_BACKUP_INTENT`:
      what the service reaches is what the lists grant it), checks
      through that handle that it is a directory and not a reparse
      point, sets its list through that handle to the same without the
      logon SID's entry, and reads it back through the same handle; a
      failure of any of these refuses the run as "an access list". So
      the program can add nothing to `key/`. **(0.1.10) Every open the
      service makes of a slot's run folders and what is in them** (at
      their making and grant, the entry removal, the run's end and the
      start pass) is an `NtCreateFile` relative to its handle on the
      slot's folder, or on a folder opened from it, with
      `FILE_OPEN_REPARSE_POINT` and without backup semantics; where this
      note names `FILE_FLAG_OPEN_REPARSE_POINT` for those opens, it is
      that. The launcher's opens (§2) and the elevated repair are not
      covered by this sentence. It opens the key by its
      full path through the file's own entry (the restricted token
      keeps `SeChangeNotifyPrivilege`, which bypasses the traverse
      check; whether that read works is owed to #77). **The program
      can move or copy the key:** it owns the file (the runner's user
      SID), so it has the owner's implicit `WRITE_DAC` and can give
      itself `DELETE` and rename it out of `key/`, as an earlier logon
      can (below); a moved or copied key in the run's folders falls to
      their cleanup, and one in the member's shared folders (§6) does
      not. No `OWNER RIGHTS` entry is added to the key: how OpenSSH
      treats one is not measured. All of this is design, not measured.
    - **Its lifetime:** at every end of the run (exit, kill, timeout,
      refusal, a failed step), the service first terminates the run's
      job, confirms it empty, then closes it; then it removes the logon
      SID's entry from `key/` if it is still there (as in the entry
      removal above; if that fails, the slot stays out of use and the
      delete goes on), and **deletes everything in `key/`**, before any
      other cleanup; it does so even when the job cannot be confirmed
      empty (the slot then stays out of use, as for any unconfirmed
      end). If `key/` itself has become a reparse point, it is removed
      as one, never followed, and the slot stays out of use. It deletes as itself through its full
      control of `key/` (the file's own list does not name it). **It
      never follows a link:** it opens `key/` and every entry in it with
      `FILE_FLAG_OPEN_REPARSE_POINT` and deletes the entry itself, a
      reparse point as itself, never its target, with POSIX delete
      semantics and the read-only attribute ignored
      (`FILE_DISPOSITION_POSIX_SEMANTICS` and
      `FILE_DISPOSITION_IGNORE_READONLY_ATTRIBUTE`). It **confirms the
      delete** with a no-follow open of each path, which must fail with
      `ERROR_FILE_NOT_FOUND`, and by enumerating `key/` empty (said
      plainly: a handle opened with `FILE_SHARE_DELETE` before the
      delete, by a process outside the job, still reads the key after
      the confirm, until that handle closes; POSIX semantics remove
      the name, not an open file); anything
      else keeps the slot out of use, and `status` names it. **The start pass:** at the service's start, before it
      uses a slot, it removes each slot's leftover `key/` and run
      folders, and everything in them, the same way (no-follow, each
      reparse point removed as itself); what it cannot remove keeps that
      slot out of use. **The elevated repair** removes the same leftovers
      the same way: it runs elevated, so following a link there would
      reach anything on the machine, and it never does. The
      key is **deleted, not overwritten**: its bytes may stay on the
      disk's free space (said plainly). (0.1.17, the owner's a, GC
      #30126.) This stays so for now: the service holds no write on the
      key file, and an entry for the service in its list would make
      OpenSSH refuse the key (measured, above). How to overwrite it is
      decided once the binding field owed to VAULT-MESSAGING exists. **A blocked delete:** a handle
      held by a process outside the job (an earlier logon's process, a
      scanner) can keep the file; the slot then stays out of use until
      the delete succeeds or the elevated repair removes it, and the
      file stays readable to the runner's logons until then.
    - **Said plainly:** an earlier logon of the runner can read that
      key, and take its list, for as long as it exists, since it names
      the user SID every logon of the runner shares; no list gives ssh
      a key the runner's other logons cannot read. **The window** runs
      from the launcher's write, before the program exists and before
      the service's late checks (the launcher-gone check of step 9, the
      `key/` entry removal, the SID match, the thread, job and image
      checks and the last hive check), so a refused run
      had its key on disk too, until the delete at its end; **if the
      service crashes**, until the service starts again (the run's job
      ends with the service, but the file stays on disk until the
      restarted service deletes it); and while a delete is blocked
      (above).
      git's own ssh does not check the key's owner. **Owed for this
      way (none written here):** the binding field (VAULT-MESSAGING
      §10.11, the owner's; §10 below); where the member learns of this
      exposure (a README text, the owner's); the measurement of the
      launcher's write, `key/`'s list, the bypass-traverse read and the
      deletes (#77). Not covered, said plainly: an object
    the program creates with its own protected access list (Python's
    private folders, the ssh key), or a file moved in from elsewhere
    on the volume, keeps the list it was given (above); the
    READ_CONTROL left to the owner lets any logon of the runner read a
    file's access list, which names the run's logon SID (information
    only). The member's shared folders (§6) grant the runners' SIDs,
    so what a run writes there is open to any logon of that runner;
    this rule covers only the run's own folders. The secret folder
    keeps its own list (above). At the run's end the service empties
    and deletes every run folder. **Cleanup never follows a reparse
    point:** the service opens every entry with
    `FILE_FLAG_OPEN_REPARSE_POINT`, removes a reparse point itself, as
    the service, and never descends through one. It opens **each run
    folder itself** that way too, not only the entries inside: a run
    could turn an empty run folder into a junction in place, so if
    the folder has become a reparse point, cleanup removes it as one
    (design, from Windows' semantics; not measured). A folder it cannot
    empty keeps the slot out of use, and `status` names it, until the
    elevated repair removes it (it fails secure). **The common case is
    a runtime's private folder:** one a program makes with its own
    protected access list (for example Python 3.12.4 and later,
    `os.mkdir(mode=0o700)` and `tempfile.mkdtemp`), which the service
    may not be able to empty. **Said plainly:** two ordinary Python
    runs that leave such a folder could take both slots out of use
    until an administrator runs the repair. **Owed to the owner (no
    member text written here):** where the member learns this. **A
    design option for the lead and the owner (design, not decided):**
    before the slot is judged, a cleanup pass runs as the runner,
    inside a fresh job, and removes what the run left; what it cannot
    remove still keeps the slot out of use. Measured under wbl and wbn
    (#77 rounds 5e and 5f): the service's first removal of the run
    folders failed on Python's private folders, the runner's own pass
    removed them, and the service's removal then succeeded.
  - **Routes outside the job, as measured** (each from a run, with
    controls, on the seclogon path of the time; to be repeated on this
    path in #77): WMI `ConnectServer` and seclogon were refused (#77
    at d0da25d and fa3c14b) under both the program's restricted
    token and the launcher's unrestricted one; WMI through a scripting
    moniker (weak evidence: it exited with no text), WMI with security
    skipped, BITS and COM activation were tried under the restricted
    token only, and were refused (fa3c14b). No process escaped. COM
    activation of a local server as the launching user from inside the
    run was refused (0x80070005, no marker written), while a standard
    user outside a job launched a server registered with the same launch
    permission (Everyone and Authenticated Users) and it wrote its
    marker (its call returned 0x80080005, as expected for a server
    that registers no class), and an administrator's control wrote it
    as well (measured by vettid/vettid-agent#77 at 06f4230); why the
    run was refused is not shown, and only this kind of activation was
    tried (§3 still treats a broad-permission "Interactive User" class
    as launchable). These are to be repeated on this path in #77 (its
    tokens carry BATCH, not INTERACTIVE). A batch logon with a leaked
    runner password (console and `runas` sign-in are refused, #22440
    a) is outside the job by nature. None
    of these is covered by the job; the logon lock covers them as far
    as the list above allows.
  - **Scheduled tasks.** At install, before a runner first runs, each
    runner gets the deny entry `(D;CI;0x40116;;;<runner SID>)` on
    `C:\Windows\System32\Tasks` and `C:\Windows\Tasks` (add file, add
    subfolder, write EA, write attributes, WRITE_DAC). Measured with
    baselines and controls (#77 at eb2e9ca, on the seclogon path; to
    be repeated on this path in #77): under it, `schtasks /create`,
    `/xml`, `/ru <runner>`, the Task Scheduler's COM interface, a new
    task folder and a task in the runner's own earlier folder were
    refused, and each worked for a runner without it. The entry does not
    reach protected subfolders such as `Tasks\Microsoft`, and
    **existing** task files and folders a runner can change were found
    (a lower bound: 14 writable task files, 2 of them running as SYSTEM
    or a service, on the CI image; the measurement was stopped, owner's
    decision b on #21903). So **`install` also walks the Tasks tree and
    puts the same runner deny (0.1.12: a stricter one, below) on every existing task file and folder
    whose access list would let that runner change it**, before a
    runner's first run (design; whether it closes every such file is
    not measured, #21903). (0.1.12, as vettid/vettid-agent#112 built)
    On those items the deny is stricter than the top folders': it also
    denies delete-child, delete and write-owner. On a folder it is
    container-inherit (CI), so it reaches the subfolders that inherit;
    each task file the runner could change gets an entry of its own.
    "Would let that runner change it" is an Authz access check for the
    runner's SID with the groups Authz finds for it, plus the batch
    logon's BATCH, LOCAL and This Organization, for any right the
    stricter deny covers; an item the
    runner could still change after its entry, such as one it owns,
    refuses the install. A top folder that grants the runner any of
    those rights beyond the top entry refuses the install too. On CI's
    Windows image 16 of 329 items needed an entry of their own. On this
    path (a real run's launch, vettid/vettid-agent#112's end-to-end
    test) `schtasks /create` as the runner is measured refused; the
    other routes above are measured on the seclogon path only. **The service itself reads both top folders'
    descriptors before every run** (measured: it can) and refuses runs
    if a runner's entry is missing; the elevated `status` re-checks the
    whole set, and says what is missing. A refusal for a missing entry
    is kept in the service's state until `install --upgrade` or the
    repair restores it. (0.1.12) Only a missing entry is kept; a top
    folder that can't be read refuses that run only. The hold binds the
    running service at once; it lasts across a restart once its file is
    written. (0.1.14, as built, vettid/vettid-agent#114) `install --upgrade`
    (A5.5 part 7) gives both runners a new password and hands the pair to
    the service with `tasks_restored`; the service stores the pair, then
    checks both run accounts' entries on both top folders itself, and ends
    the hold only if that passes (it ends at the service's next start).
    Without a pair in the request it clears nothing. The other way out is
    removing the pairing (`vettid-agent uninstall`, A5.5 part 6, 0.1.13) and
    installing it again. Uninstall removes only that pairing's runners'
    entries, one by one (never a saved descriptor put back), before it
    deletes the accounts. (The probe restored a saved descriptor; that
    is a test method, not how uninstall works.) Runners now hold the
    batch logon right (§3; the lead's call under #22326 a), which also
    lets a leaked password register a batch or S4U task as the
    runner; task creation from a run stays closed by the deny entry,
    which #77 re-measures with the right granted.
  - **The elevated `status` and repair sweep by owner (design, to be
    measured in #77; the premise that a standard user cannot set a
    process object's owner other than itself is from Windows'
    semantics, not measured; the launcher's process object is owned
    by the runner, measured, #77 round 5b item 26).** They end every runner process outside
    a live run's job, report it, and say so: a process found there
    means something left a run's job. In detail:
    - **Live jobs come from the service.** The elevated `status` asks
      the service, over the channel (§4), for each live run's job
      process ids with their creation times and for the slots with a
      "launcher being created" record. If the service is not running,
      no job is live, and every runner process is outside one.
    - **Opening:** the process lists of a run grant Administrators no
      query or terminate right, so the sweep enables
      `SeDebugPrivilege` and opens each process for
      `PROCESS_QUERY_LIMITED_INFORMATION|PROCESS_TERMINATE|READ_CONTROL`.
      If that combined open is refused (a protected process, for
      example), it reopens for `PROCESS_QUERY_LIMITED_INFORMATION`
      only. Process ids 0 and 4, and a process that has exited between
      the listing and the open, are skipped.
    - **Identifying:** by the process object's owner SID, and, as a
      second source, by its token's user SID, read through the
      Administrators `TOKEN_QUERY` entry that every token list of a
      run carries, `(A;;0x8;;;BA)` (the launcher token's own list set
      by the launcher, the program token's own list, and the default
      lists, so that the tokens of the program's descendants carry it
      too; measured on this path: an administrator opens the
      launcher's token for `TOKEN_QUERY` and reads its user and logon
      SID, and is refused `READ_CONTROL`). For the launcher, whose
      object owner is the runner (measured, item 26), the token's user is
      the source relied on, after the service's own record (above).
      **Said plainly:** the token entry serves only processes that have
      not rewritten their token's list; the logon SID has `WRITE_DAC` on
      its own token, so a process can remove it. A process identified as
      not a runner's is left alone.
    - **Ending and holding:** before ending a candidate, the sweep
      tests `IsProcessInJob(process, NULL)`: a process in no job is
      certainly outside every run's job; one in some job is checked
      against the service's live jobs again (a live run may have made
      a new child since the first read) and ended only if it is still
      outside them. A runner process outside every live job
      is ended and reported (its process id, image and session). Only
      one it cannot end, or cannot identify (neither its owner nor its
      token can be read), keeps the slots out of use until an
      administrator resolves it. A slot with a "launcher being
      created" record: if the service reports that create in
      progress, the sweep waits for that create to finish (the
      launcher is in its job from creation) and reads again; otherwise the record is a crash's leftover the service
      could not clear itself (above), and the sweep
      ends that slot's runner processes outside every job, then clears
      it.
    - **Without `SeDebugPrivilege`** (some hardened machines take it
      from Administrators), the sweep cannot open a run's processes:
      `status` says so and the slots it would have to clear stay out
      of use. **Said plainly for the owner:** on such a machine a
      leftover process, or a crash's record, keeps its slot out of use
      until an administrator who holds the privilege runs the repair.
    - **Owed:** how many processes on a clean machine the sweep cannot
      identify (a #77 measurement: if it is not zero, the fail-closed
      rule needs a rule for them), and the `status` texts, owed to the
      owner (no member text written here).

    (In a default list the 0x8 is not mapped per object type: on a
    process it is `PROCESS_VM_OPERATION` and on a thread
    `THREAD_GET_CONTEXT`, for Administrators only, who are trusted
    here. The service's 0x101001 is likewise unmapped where the object
    is a token: there it is `TOKEN_ASSIGN_PRIMARY` with `SYNCHRONIZE`,
    and the 0x1000 bit has no meaning on a token. The service now holds
    the privilege to assign a primary token (§3), so on a token the
    program makes without a list this lets the service start a process
    as the runner, which it can already do through its own logon; it
    gives the service nothing new.) A3.10c tests check that the
    elevated `status` finds and ends a program's descendant outside a
    job, and one that has stripped the Administrators entry from its
    token's list (found by its owner); that a missing
    `SeDebugPrivilege` is reported and keeps the slots out of use; that
    a candidate in some job is checked against the live jobs again
    before it is ended; and that a crash's "launcher being created"
    record keeps its slot out of use until the restarted service ends
    the recorded launcher (creation time matched, end confirmed) or,
    failing that, the sweep clears it.
  - **What a run can leave, as measured** (GC #21721, #77 at 2a614e3,
    on the seclogon path; to be repeated on this path in #77): a run
    cannot create a Run key (with no profile loaded, `HKCU` is
    `.DEFAULT`, and the create is refused) or write a file in
    `C:\Users\Public` (refused), so there is nothing to remove there.
    **The runner's profile is never loaded:** the service builds the
    launcher's environment with `USERPROFILE`, `HOME`, `TEMP`, `TMP`,
    `APPDATA` and `LOCALAPPDATA` pointing at the run's folders (measured
    on this path: they point there and work), and the runner's registry
    hive is not loaded, so `HKEY_CURRENT_USER` falls back to `.DEFAULT`
    (self-reported). What that means for tools that read or write
    `HKCU`, or ask Windows for their known folders rather than reading
    the variables: writes to `HKCU` are refused ("Access is denied",
    measured, #77 rounds 5c and 5d, #22492, #22556), so such tools are
    noted as possibly failing. **The hive loaded by another logon**
    (measured, round 5b item 28: an administrator's `LoadUserProfile`
    made a run's `HKCU` write land in `HKU\<runner SID>`, and the
    service sees the loaded hive as present, its open refused with
    "Access is denied", so it can detect the load): console and
    `runas` sign-in are refused to runners (§3, #22440 a), but a task
    run as the runner, or an administrator, can load `HKU\<runner SID>`
    and `HKU\<runner SID>_Classes`; while they are loaded, a run's
    `HKCU` resolves to them, and per-user COM registrations or Python
    paths planted there would load code into the program. So at each
    of the hive checks (§2 step 6: before the launcher is created,
    before the secret-pipe write for an `env` secret or the key file,
    and just before the program's resume) the service checks that
    neither is loaded: only
    `ERROR_FILE_NOT_FOUND` on opening both keys counts as not loaded,
    and anything else, the measured loaded state `ERROR_ACCESS_DENIED`
    included, refuses the run (§2 step 6; the text is owed to the
    owner). **Each run has its
    own temporary folder,** made by the service, with `TEMP`, `TMP` and
    `GetTempPath` pointing at it (measured: the run's files landed
    there, and the service deleted every entry and the folder, even one
    whose descriptor it could not read, through the folder's delete
    right). A folder a runner leaves in `%windir%\Temp` with an
    owner-only access list cannot be removed by the service (measured);
    other places a standard user can write (`C:\ProgramData`, the drive
    root and the like) are not examined. What stays there is not covered
    by the logon lock; the elevated repair removes it.

  On every platform, a slot whose cleanup cannot be confirmed stays
  out of use, and `status` says so. Tests: a daemon
  forked by one run is gone before the next run starts.
- **What the separation gives.** The agent can still call every tool:
  reaching the tools is its job, and the vault's rules decide what it
  gets. It can no longer read the connector's keys or state, a run's
  secret file, a run's environment or memory, or a proxy's value. A run
  can read its own secret, which it was given, and nothing else the
  connector holds.
- **What it does not give, said plainly.** A run is still steered by
  what the agent can write (its arguments, and the files in a shared
  folder, §6). Any agent app in the member's account can use any of
  the member's pairings through the channel, as before. `pair`,
  `forget` and `share` need an administrator (§5). The vault cannot tell which mode a pairing runs in (AG11 is
  self-asserted): "runs and proxies only in this mode" is the
  connector's own policy, and an agent that pairs a connector of its
  own making can ask for `item.run` itself. So the member approves only
  pairings they made, and the phone shows each pairing as today.

## 3. Accounts and install

The install needs an administrator once. The connector never runs
elevated or as SYSTEM (AGENT-PLAN §4.7).

| Platform | Connector account | Runner account | Started by | State |
|---|---|---|---|---|
| Windows | `NT SERVICE\vettid-agent-<n>` (a virtual service account; holds `SeAssignPrimaryTokenPrivilege` by an LSA grant, 0.1.6) | local users `vtdr-<8 hex>-1` and `-2`: batch logon right granted, console (interactive), RDP and network logon denied (0.1.6; console by the owner's a on #22440), hidden from the sign-in screen, a random password kept only under the connector's DPAPI | a Windows service | `%ProgramData%\VettID\agent\<n>\`, owner the service SID only |
| macOS | a hidden user `_vettid<n>` | hidden users `_vettidrun<n>a` and `b` | a launchd daemon | `/Library/Application Support/VettID/agent/<n>/`, 0700 |
| Linux | a system user `vettid-agent-<n>` | system users `vettid-run-<n>-1` and `-2` | a systemd system service | `/var/lib/vettid-agent/<n>/`, 0700 |

- **Windows privileges (0.1.6, owner's a on Ground Control #22341).**
  Services get `SeImpersonatePrivilege` by default, and code holding
  it has known ways to SYSTEM. The connector's account is always the
  virtual service account (0.1.3, the owner's decision, GC #15936;
  measured on windows-2025, vettid/vettid-agent#53). By default it
  holds `SeImpersonatePrivilege` and lacks
  `SeAssignPrimaryTokenPrivilege` and `SeIncreaseQuotaPrivilege`. The
  installer grants **`SeAssignPrimaryTokenPrivilege` ("Replace a
  process level token") to `NT SERVICE\vettid-agent-<n>` through LSA,
  that one privilege only**, sets the service's required-privileges
  list to exactly `SeChangeNotifyPrivilege` and
  `SeAssignPrimaryTokenPrivilege`, and sets `SidType` unrestricted.
  Measured (vettid/vettid-agent#77 at 1edfce7, Ground Control #22418):
  the service then holds exactly those two privileges;
  `SeIncreaseQuotaPrivilege` is not held and not needed (as measured
  for route A in 0.1.3). The service uses the privilege for one call
  only, `CreateProcessAsUser` of a run's launcher (below), and enables
  it only around that call. It checks
  its own token at start and refuses to run, with an Event Log entry
  and `status` saying why, if it holds any privilege beyond
  `SeChangeNotifyPrivilege` and `SeAssignPrimaryTokenPrivilege` (in
  particular `SeImpersonatePrivilege`, `SeIncreaseQuotaPrivilege` or
  `SeTcbPrivilege`), or if its account is in Administrators or any
  group beyond the defaults (the virtual account's default groups are
  still to be read: step 3 of vettid/vettid-agent#60 did not read them;
  the self-check compares with that list) (the lead's call, 0.1.3 fix
  round). **A missing grant:** the privilege is in the
  required-privileges list, so the service control manager
  refuses the service's start when the account lacks it.
  (0.1.15, measured on windows-2025 CI by vettid/vettid-agent#117) The
  refusal is `StartService` failing at once with error 1297
  (ERROR_INCOMPATIBLE_SERVICE_PRIVILEGE), not 1314, and the Windows
  Server 2025 test observed no Event Log event 7000 for that start, so
  nothing is read from the Event Log: the stub's own start gets the
  1297 and names the missing grant (a text owed to the owner). 1297 is
  any unmet required privilege: when the account's rights can't be
  read (a member's call) the text names that right as the likely
  cause; an elevated read that finds it missing says so; and when the
  grant is held the text names `SeChangeNotifyPrivilege` as the next
  to check. `install --repair` gives the grant back: it reads the
  account's rights, grants only that right to this pairing's service
  SID when the account holds no right at all (an account holding any
  other right is refused, and nothing is granted), stops unless the
  read-back is exactly that one right, and takes off only that right
  again if the repair then fails (keeping the hold when that undo
  fails). Uninstall removes the
  LSA grant before it deletes the service. **Said
  plainly:** 0.1.3 rejected this grant ("route A") because that
  privilege alone is widely treated as enough to reach SYSTEM (the
  public potato-family tools), so a compromised connector could likely
  become SYSTEM. That reason still holds; the owner's a on #22341
  grants it to close the windows of the seclogon path (§2). Identifying
  the pipe's client does not need the impersonation privilege.
- **Starting a run as the runner.** Windows, in stages (the lead's
  call, 0.1.3 fix round; the path changed in 0.1.6, owner's a on
  #22326: `LogonUser` and `CreateProcessAsUser` by the service in place
  of the secondary-logon service). "Measured" below is
  vettid/vettid-agent#77 at 1edfce7 (#22418) unless another commit is
  named; the rest is design, measured in #77 before it is built.
  (a) **The service starts the launcher** (in the administrator-only
  folder with the program files), in the order of §2: the job with its
  UI limits and the output pipes;
  `LogonUser` with the runner's name and password (the password the
  connector keeps under its DPAPI), `LOGON32_LOGON_BATCH`,
  `LOGON32_PROVIDER_DEFAULT`; the logon SID read from that token; the
  desktop and the station entry, for that logon SID; the
  token's default list set (§2); the run folders granted, `secret/`
  excepted; `key/` made, for the runner-owned key file (§2); the
  report pipe and, for an `env` secret or the
  runner-owned key file (§2), the secret pipe
  made ((f)); the check that the runner's hive is not loaded (§2); the
  durable "launcher being created" record; then, with
  `SeAssignPrimaryTokenPrivilege` enabled for this call only,
  `CreateProcessAsUser` with the token: **suspended**, `lpDesktop` the
  run's own desktop (never null), `lpCurrentDirectory` the launcher's
  own administrator-only folder (never a run folder), an environment
  block the service builds (the run's `USERPROFILE`, `HOME`, `TEMP`,
  `TMP`, `APPDATA` and `LOCALAPPDATA`; no profile is loaded, §2), the
  process's and first thread's lists in `lpProcessAttributes` and
  `lpThreadAttributes` (§2, step 6), and its standard handles passed
  with `STARTF_USESTDHANDLES` and `PROC_THREAD_ATTRIBUTE_HANDLE_LIST`
  limited to them (the service makes inheritable duplicates of the
  three pipe ends for this call alone and closes them after it; every
  other handle it holds is non-inheritable), and
  `PROC_THREAD_ATTRIBUTE_JOB_LIST` naming the run's job, so the
  launcher is in its job from creation. Then the launcher's process id
  and creation time written into the record, its place in its job
  checked (`IsProcessInJob`; on a failure the suspended launcher is
  ended through the create's handle and its end confirmed by a wait on
  it), the record cleared only after that check succeeded or that end
  was confirmed (§2 steps 6 and 7), and the resume, whose
  `ResumeThread` count must be 1. **The job is mandatory**
  (the service cannot end a program without it), with no breakaway
  and the UI limits `JOB_OBJECT_UILIMIT_HANDLES`, `GLOBALATOMS`,
  `DESKTOP`, `READCLIPBOARD`, `WRITECLIPBOARD`, `EXITWINDOWS`,
  `SYSTEMPARAMETERS` and `DISPLAYSETTINGS`, set when the job is made,
  before the logon. Measured (#57): CreateDesktop is denied only with
  them, and global atoms are separate only with them. A run whose job
  or limits cannot be set is refused.
  (b) **The launcher locks its own token** and sets no process or
  thread list of its own: its process and first thread got their
  lists at creation, and every thread it makes gets the token's
  default list, which the service set (§2). The token's own list
  becomes SYSTEM full plus `OWNER RIGHTS` with only `TOKEN_QUERY`, and
  Administrators `TOKEN_QUERY` (`(A;;0x8;;;BA)`, for the elevated
  sweep, §2). The launcher's primary token is owned by the runner, so
  `OWNER RIGHTS` applies to it (measured, #77 round 5b item 26; the
  kernel also gives Administrators `TOKEN_QUERY` on it). Measured
  (0.1.3, the seclogon path): without the launcher's locks the
  program could open the launcher's process (VM_WRITE, CREATE_THREAD,
  WRITE_DAC) and token (DUPLICATE, IMPERSONATE, READ_CONTROL,
  WRITE_DAC, WRITE_OWNER) and copy its unrestricted token, even after
  the launcher had exited and the service had closed its handles to it
  (something kept the dead launcher's object alive; not a conhost; the
  holder is unknown). On this path the launcher's lists grant the
  logon SID (§2 steps 4 and 6; it cannot run without the default
  list's entry), so **the program must never run while the launcher
  exists**: the program stays suspended until the service has read
  the launcher's exit code, closed every handle it holds to the
  launcher and (0.1.9) the report and secret pipes, and confirmed the
  launcher gone (§2 step 9; measured,
  round 5e: after that, every open of the launcher by the resumed
  program failed). Any other logon of the runner holds a different
  logon SID and gets no open of the launcher (measured: every open
  refused at every stage). The token lock is kept as a second barrier.
  (c) The launcher opens and holds `cwd` (AGENT-PLAN §4.9), and (0.1.7) one
  entry in it (below), and builds a
  restricted token with `CreateRestrictedToken` from the token handle
  it opened before its lock: every privilege removed but
  `SeChangeNotifyPrivilege`. The batch logon gives no INTERACTIVE group
  (measured), so the INTERACTIVE deny-only step of the seclogon path is
  not needed; the token has LOCAL and CONSOLE LOGON (measured). **The
  lead's call (design, to be measured in #77):** the restricted token
  makes CONSOLE LOGON deny-only and keeps LOCAL; #77 measures that git,
  node, python and ssh are unaffected. It sets the restricted
  token's default access list and its own list (both below), then
  starts the program with `CreateProcessAsUser` on that token,
  **suspended** and **`DETACHED_PROCESS`**, with
  `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` limited to the standard handles,
  in the held folder, with the environment block it builds (holding an
  `env` secret, if that is the way, (d)).
  **(0.1.7) The working folder through the program's start.** **The
  hold.** The launcher opens `cwd` (the run's `cwd`, VAULT-MESSAGING
  §10.11) once, with
  `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|READ_CONTROL|SYNCHRONIZE`, sharing
  `FILE_SHARE_READ|FILE_SHARE_WRITE` and never `FILE_SHARE_DELETE`, with
  `FILE_FLAG_BACKUP_SEMANTICS` (design); a failed open is the
  working-folder text of AGENT-PLAN §11, as today. "Listable" is
  answered by `AccessCheck` with the program's token for `FILE_LIST_DIRECTORY`
alone. The open
  must hold `FILE_TRAVERSE`: Windows counts only an open holding read
  data, execute, write, append or `DELETE` in its sharing checks, so an
  open with attribute rights alone holds nothing (measured:
  vettid/vettid-agent#87's image hold with attribute rights only did not
  stop a rename; with `FILE_EXECUTE` it did). After the create and
  before it exits, the launcher puts the handle into the suspended
  program with `DuplicateHandle` with
  `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|SYNCHRONIZE` (not
  `DUPLICATE_SAME_ACCESS`; not inheritable), then closes its own. It
  first checks with `AccessCheck` that the program's token is granted
  each of those three rights on the folder, and refuses the run as "an
  access list" if not, so the program gets no right its token lacks. It
  and the held entry's handle (below) are the program's only handles
  beyond its standard handles; neither is inherited, so the handle list
  stays as above. The launcher reports the
  handle's value in the program and the folder's volume serial number
  and file index (the 128-bit file id where the volume gives one); a
  missing or invalid value refuses the run before the secret's grant. A
  failed duplicate is the step "the start": the launcher reports it, the
  service ends the job and refuses the run (§11). **What it stops
  (measured, vettid/vettid-agent#88, windows-2025, 200 of 200 each):**
  with only the launcher's hold, which ended at its exit, a rename of
  the folder with the program suspended succeeded and the program
  started in the folder put at the path; with the program holding the
  handle, a rename or delete of the folder, a rename of a parent folder
  and a POSIX-semantics rename over it were all refused. So while the
  handle is open, the folder and every folder above it to the volume's
  root cannot be renamed, moved or deleted, by the member either
  (Windows says the folder is in use). Nothing relies on the program
  keeping it after its start. **What it does not stop (measured, #88):**
  an **empty** folder can be turned in place into a junction by anyone
  who may write its attributes or data (`FSCTL_SET_REPARSE_POINT` with
  `FILE_WRITE_ATTRIBUTES` or `FILE_WRITE_DATA`), before the start or at any time during the
  run; the held handle does not prevent that, and whatever reaches the
  folder by its path follows the junction: the loader, which opens the
  working folder by its path when the program starts, and after the
  start every child the program starts without a working folder of its
  own, full paths built from the working folder, and the search of the
  current folder for libraries. Writing the plain handle into the
  suspended program's own working-folder slot before the resume does not
  help: the loader ignores it (0 of 391).
  **(0.1.7) The hold of an entry (owner decision a, GC #24192; measured,
  vettid/vettid-agent#89).** A folder that is not empty cannot be turned
  into a junction or a symbolic link (refused as "the directory is not
  empty"), so the launcher keeps `cwd` from being emptied: after its
  open of `cwd` and before its report, when `cwd` is listable, it lists
  `cwd` through a relative open of the held handle and holds **one
  entry** in it, opened relative to the held handle with
  `FILE_FLAG_OPEN_REPARSE_POINT|FILE_FLAG_BACKUP_SEMANTICS`, sharing
  `FILE_SHARE_READ|FILE_SHARE_WRITE` and never `FILE_SHARE_DELETE`, with
  a right the sharing check counts and the program's token is granted
  (`FILE_TRAVERSE` for a folder, `FILE_READ_DATA` for a file, each with
  `FILE_READ_ATTRIBUTES|SYNCHRONIZE`; checked with `AccessCheck` as for
  `cwd`; the launcher's own open adds `READ_CONTROL`). It reads the
  listing to its end or until it has 4,096 entries that are not reparse
  points (chosen; reparse points do not count toward that cap, and the
  whole read is bounded separately at 65,536 entries, chosen), and tries the entries
  in this order (chosen; not in the spec before 0.1.7): `.git`, other
  subfolders, then folders that tools delete and rebuild (`build`,
  `dist`, `out`, `target`, `bin`, `obj`, `node_modules`, `.cache`,
  `.dart_tool`, `.gradle`, `.next`, `__pycache__`, `.venv` and the
  like), then files. An entry that is a reparse point (in the listing,
  or through its own handle) is not held in that order (0.1.8: a link
  is held only when no entry that is not a reparse point is read,
  below), and an entry it cannot open
  so (the launcher's open of it refused, the program's token denied a
  right by `AccessCheck`, or already open by someone else without the
  sharing) is passed over for the next; an `AccessCheck` that fails (not a denial: the query itself
  errs) refuses the run as "an access list". **When the entries exist
  but every one is held open by someone else** (every entry examined
  that is not a reparse point failing its open with a sharing violation
  or as delete-pending; the examined entries are the first 4,096 read
  that are not reparse points, so a folder whose first 4,096 are all busy is refused even if a later
  one is free, fail closed), the launcher refuses the run as "the
  working folder in use" (owner decision a, GC #24215; AGENT-PLAN §11
  "Working folder in use"): running without the hold would leave a
  folder that looks normal unprotected, and refusing gives the holder
  nothing it lacked, since an open that blocks ours (one holding
  `DELETE` or not sharing read) could as well block the launcher's open
  of `cwd`. **Any other folder with entries none of which can be
  held** (owner decision a, GC #24385) is refused too, never run
  unheld: a mix of busy entries and entries the program's token may not
  open refuses as "the working folder in use" (one or more busy), and
  entries all denied to the program's token refuse as "the working
  folder not openable" (AGENT-PLAN §11 "Working folder not openable").
  Running unheld there would let someone who can only read the entries
  (making them busy) or create one the program may not open, with no
  right to delete any, leave the folder unheld for a program that may
  itself empty it during the run (a clean build), and then make it a
  link. "Not openable" also covers, fail closed, an entry whose open
  fails for another reason (gone since the listing, become a reparse
  point, a failed attribute or id read), so the text's "check the
  folder's permissions" may not be the cause in such a rare case; and a
  folder whose first 4,096 candidates are all denied is refused even if
  a later one could be held, as for busy ones. **A listing that stops
  at a bound rather than at its end** (round 6, all three reviewers)
  never yields "empty": with no candidate held
  it refuses ("in use" if one or more was busy, else "not openable"),
  so many reparse points listed first cannot make a folder with real
  entries run unheld.
  **(0.1.8) A link held as itself (owner decision, GC #24510; measured,
  0.1.23, below).** When the listing gives no entry that is
  not a reparse point (read to its end, or stopped at the 65,536 bound
  with none seen), and only then (ordinary entries all busy or denied
  still refuse as above, without trying links), the launcher holds a
  link itself instead of running unheld. **Which links:** only a name
  surrogate of a class measured below, on NTFS (the file system's name
  read through the held `cwd` handle is exactly "NTFS"): a symbolic link (file
  or directory), a junction or a mount point. Any other reparse point
  (deduplication, AppExecLink, WSL, ProjFS, WCI, a third-party tag),
  and any link on another file system (ReFS included), is never held;
  a folder whose links are all such refuses as "the working folder not
  openable". **OneDrive and other cloud files are not changed by
  0.1.8, and their placeholder tags are never held as links.** The
  launcher and the service set no placeholder compatibility mode, so
  what they see of a cloud placeholder (`IO_REPARSE_TAG_CLOUD` and
  `_CLOUD_1` to `_F`, none a name surrogate) is what Windows gives the
  installed binaries, which Microsoft's pages describe differently (the
  Cloud Files guide: hidden from programs outside the system
  directory; the compatibility-mode pages: most applications see them,
  some hidden for compatibility). If the binaries see them, a `cwd` in
  a sync root that is itself a placeholder, or under one, is refused by the path walk (AGENT-PLAN §4.9) as today,
  and entries become no candidate; if they do not, a placeholder reads
  as an ordinary entry and is held by the ordinary rule as in 0.1.7
  (that hold of a hidden placeholder is the 0.1.7 behavior, not
  measured). Measurement (b) finds out which, and what such a hold
  does; any change (setting a mode, holding or refusing placeholders)
  is an owner decision after (b), not part of this erratum, and
  nothing here waits for (b). One case is stricter than 0.1.7, by the
  general rule: where the binaries see placeholders and a `cwd` passes
  the walk with only placeholder entries, 0.1.7 ran it unheld and
  0.1.8 refuses it. **Order and bound:** among the links read, the measured
  classes only, in the ordinary entries' order (`.git`, other folders,
  folders tools rebuild, then files) within the first 4,096 links of
  a measured class read. **The open:** relative to the held `cwd`
  handle with `FILE_FLAG_OPEN_REPARSE_POINT|FILE_FLAG_BACKUP_SEMANTICS`
  (the link is never followed), sharing `FILE_SHARE_READ|FILE_SHARE_WRITE`
  and never `FILE_SHARE_DELETE`, the launcher's own open with
  `FILE_EXECUTE|FILE_READ_ATTRIBUTES|SYNCHRONIZE|READ_CONTROL`
  (`FILE_EXECUTE`, which is `FILE_TRAVERSE`, is a right the sharing
  check counts for files and folders alike); the program's token is
  checked with `AccessCheck` for the rights its copy gets (below).
  Through the handle the launcher confirms the entry is still a link
  of a measured class (else it passes over it) and reads its file id.
  Busy or denied links are passed over as other entries are; when none
  tried can be held the run is refused, "the working folder in use" if
  one or more was busy, else "the working folder not openable", never
  run unheld. **The program's copy** of a link gets only
  `FILE_READ_ATTRIBUTES|SYNCHRONIZE` (the sharing reservation belongs
  to the launcher's file object, not the handle, so the hold is
  unchanged): it can neither read nor map the link's data, and gives
  the program nothing it could not reach by the folder's path.
  **The report and the service:** the report gives kind `link`, which
  `status` does not show (it shows the name only; no new member text).
  At check (1) the service confirms through its own duplicate the
  entry's file id and that its parent is `cwd`, as for any entry,
  reads its name the same way, reads the file system's name through
  its own `cwd` duplicate and, for a `link`, refuses the run as "the
  resume" unless it is exactly "NTFS" (a failed query counts as not
  NTFS), and compares the kind (cross-referenced in check (1) below):
  a `link` must still read as a link of a measured class (another
  measured class is accepted, since the program's copy has metadata
  rights only), and an ordinary entry must still not read as a
  reparse point; anything else refuses the run as "the resume". That
  includes a `link` that now reads as ordinary: its reparse point may
  have been removed, or it may have become a cloud placeholder the
  binaries do not see, and the service cannot tell which, so it fails
  closed; and an ordinary entry now a visible reparse point, since the
  program's copy may carry data or traverse rights the measured
  contract does not cover. A change after check (1) is the residual
  any held entry has (0.1.7). While the link is held nobody can delete
  or rename it, so the folder cannot be emptied, as for any held
  entry; removing its reparse point (`FSCTL_DELETE_REPARSE_POINT`,
  which the sharing allows) leaves an ordinary entry, still held (refused
  at check (1) if done before it).
  **The cost** is that of any held entry: nobody can delete, rename or
  replace that link for the run, nor make a hard link over its name.
  **The interim and the gate:** until the code that holds links is
  merged, a folder whose entries are all reparse points
  is refused as "the working folder not openable", never run unheld;
  that refusal is a small code change that may merge before the
  measurements, as card #24510's first PR, with its A3.10c test. The
  measurements in (a) had to be given by an erratum to this note first;
  0.1.23 is that erratum (the numbers follow the list below), and it
  names what the code's own PR still has to show. A link class
  whose measurement in (a) fails, or cannot be made, is not held; (b)
  is observation only, with no pass or fail effect on the code, its
  expected results stated as expectations; and any change to
  this decision goes to the owner. **The measurements**, each recorded
  with the file system, Windows build, tag, caller, rights, the
  provider and its version where there is one, and the file id,
  parent, tag and placeholder state before and after as seen by an
  observer with placeholders exposed, N = 30 per variant as in #89, the
  hold taken by the installed launcher and service binaries (not by a
  test's own process; 0.1.23: for (a) see "Still to show" below; the observer with placeholders
  exposed is (b)'s only). Each operation against a held entry passes only
  when it is refused while held (the sharing violation or denial
  recorded) and succeeds in an unheld control run; each query passes
  only when it gives the stated result, recorded; a variant that does
  not apply is marked so, with the reason. (a) For each link class
  (file and directory symbolic link, junction, mount point), on NTFS:
  delete, rename, POSIX delete, a delete-on-close open,
  `FILE_DISPOSITION_ON_CLOSE`, a superseding and a POSIX rename onto
  the name, a hard link made over the name with replace (and with
  POSIX semantics), a delete through a second hard link, and
  `FSCTL_DELETE_REPARSE_POINT` then delete, by the link's owner and by
  an elevated administrator with the symbolic-link privilege; #89's
  end-to-end attack (empty the folder, then set a junction on `cwd`),
  0 of N with the hold against N of N without; a relative open through
  the program's copy, by a child's name and by an empty name, with and
  without `FILE_OPEN_REPARSE_POINT`, reaching nothing the path does
  not (compared with the same restricted token by path); the link
  still reads as a reparse point of its class to the binaries;
  `FileAttributeTagInfo` and `GetFinalPathNameByHandleW` through the
  service's duplicate (the exact string: the link's own path);
  `AccessCheck` on file links under the member-folder grant; each kind
  change at check (1) above, with its stated outcome. (b) For OneDrive,
  in a real OneDrive folder on a Windows test machine with the owner's
  permission, and a test sync root (`CfRegisterSyncRoot`,
  `CfCreatePlaceholders`, its operations from the provider's own
  process) in CI, nothing changed in the binaries: the placeholder mode
  the installed launcher and service have (read with
  `RtlQueryProcessPlaceholderCompatibilityMode`, and the effective mode
  of the threads that list and query, if it differs), the attributes
  and tag each binary actually reads for a dehydrated file, a hydrated
  file and a folder there, whether the path walk
  and check (1) pass a `cwd` there, and if so, for an entry held there
  (dehydrated and hydrated), the operations in (a), a cloud-side delete
  or rename during the run, what "Free up space" does, whether the hold
  recalls data, and #89's attack there (expected 0 of N); also with the provider
  stopped and the folder not populated. (b) is done on card #24510,
  with (a), and its results go to the owner with the lead's
  recommendation. Not measured, stated: ReFS (links
  there are never held).
  **(0.1.23) What (a) gave** (vettid/vettid-agent#200, run 51950232561 at
  48688c4: Windows Server 2025, build 26100, NTFS, this one build only;
  N = 30 per class, operation, actor and maker of the link). The hold is
  the launcher's open as above, relative to the working folder's handle,
  taken by the test's own process. It was measured with that handle open,
  and with only a copy with `FILE_READ_ATTRIBUTES|SYNCHRONIZE` left in a
  runner's process after the handle was closed, which is the state once the
  launcher has exited; both gave the same. The actors were the member, a
  runner (its plain logon token) and an elevated administrator, each
  given full control of the folder and the links, so that only the hold
  could refuse; all three gave the same result in every row of the
  operations on the entry. The links were made
  by the administrator and again by the member's own account (not the
  mount point: `SetVolumeMountPoint` refused the member).
  - **All four classes pass** (file and directory symbolic link,
    junction, mount point). Refused 30 of 30 while held, and done 30 of
    30 without a hold: delete, POSIX delete, a delete-on-close open,
    rename, POSIX rename, a move out of the folder, a file renamed onto
    the name with POSIX semantics, and a hard link over the name with
    replace and POSIX semantics; for a file link also the rename and the
    hard link onto the name without POSIX semantics. Each refusal was a sharing
    violation, or for the last two access denied; none left a pending
    delete. Afterwards the path still led to the entry with the same file id
    and reparse data, and it could be deleted.
  - **#89's attack:** with the hold the folder was never emptied, so
    setting the junction failed as "the directory is not empty" (0 of 30
    succeeded for each class and actor, against 30 of 30 without a hold).
    With `FSCTL_DELETE_REPARSE_POINT` first, the link became an ordinary
    entry with the same file id, which was still held: its delete was
    refused, and so was the junction.
  - **What the hold doesn't stop:** whoever may write the link's
    attributes or data can change its target or remove its reparse point
    (30 of 30). A runner with only the member-folder grant (0x1200a9)
    can't (access denied, 30 of 30). So the hold keeps the entry, not what the link
    means. That can't empty or replace the working folder, nor widen what
    the program may do. It can lead a program that goes through the link
    elsewhere during the run, and no check reports it, as with any other
    link in the folder. Sharing read only wouldn't change it: an open with
    `FILE_WRITE_ATTRIBUTES|SYNCHRONIZE` only, which the sharing check
    doesn't count, still does both (30 of 30). The sharing stays as above.
  - **The rights matter:** a first open with only
    `FILE_READ_ATTRIBUTES|SYNCHRONIZE` doesn't stop a delete or a rename
    of the link (done 30 of 30). The copy above works because the
    reservation belongs to the launcher's open.
  - **The link is never followed:** the open works with the target
    missing and with the target open without sharing (30 of 30; not
    measured for the mount point).
  - **Opens relative to the program's copy** reach nothing but the link
    itself: a child's name gives `STATUS_REPARSE_POINT_NOT_RESOLVED` (for
    a file link `STATUS_OBJECT_PATH_NOT_FOUND`, and by path too); an empty
    name gives `STATUS_IO_REPARSE_DATA_INVALID`, or with
    `FILE_OPEN_REPARSE_POINT` the link itself (the same file id). By path
    the same account follows the link.
  - **Through a duplicate** `FileAttributeTagInfo` gives the class's tag
    (junctions and mount points share one) and
    `GetFinalPathNameByHandleW` the link's own path. `AccessCheck` grants
    a runner under the member-folder grant the hold's rights for every
    class, file links too.
  - **Not applicable, with the reason:** `FILE_DISPOSITION_ON_CLOSE`
    ("not supported" for a link without a hold; with it, the open it needs
    is refused). Onto the name of one of the three folder classes: a
    rename or a hard link without POSIX semantics (access denied without a hold)
    and a POSIX rename of a folder ("not a directory"). A second hard link
    to one of those (can't be made). Deleting a file link through a
    second hard link works and leaves the held name as it was.

  **Still to show, in the PR of the code that holds links, before it
  merges** (0.1.23). With the launcher's release build and the service's
  own start code in a Windows service (a throwaway one for the test, as in
  the connector's other tests of a run), for each class, N = 30. The run's own runner has the member-folder grant only.
  The actors that try to change the entry are the member, another runner
  and an elevated administrator, each given the rights for the operation
  (for the other runner, a grant with write and delete just for the test),
  so that only the hold can refuse. Each such row asserts the exact
  refusal and has a control without a hold that succeeds; "not supported"
  and any unexpected error are told apart from a refusal:
  - an unchanged link passes check (1): the service reads its file id,
    parent, name and class itself, the report's kind is `link`, and the
    exact string that `GetFinalPathNameByHandleW` returns is recorded; and
    each kind change at check (1) above has its stated outcome;
  - #89's attack end to end, delete, rename, and an ordinary file renamed
    onto the name with POSIX semantics, after the launcher has exited and
    while the program runs;
  - the reparse point removed after check (1): that this succeeds and the
    entry is then an ordinary one with the same file id is asserted
    first; then the delete and the junction are refused;
  - the program's copy has `FILE_READ_ATTRIBUTES|SYNCHRONIZE` only, and
    opens relative to it, with the program's restricted token, reach
    nothing that the same token doesn't reach by path;
  - AGENT-PLAN A3.10c's tests for the link-holding code (a class not
    measured, another file system, the order and the 4,096, and a
    report that gives "only reparse points" as the reason nothing is
    held, which the service always refuses).

  The rule about a refusal and its control is for the rows that try to
  change the entry; the other rows assert their own stated result. The
  state as seen by an observer with placeholders exposed belongs to (b).

  A class that fails one of these is not held.
  A failure to list a folder `AccessCheck` reports
  listable refuses the run as "the start". Finding none to hold
  otherwise (a listing read to its end that is empty, or a folder not
  listable) is "nothing to hold" below.
  Honest refusals this rule brings (chosen, reported to the owner): a
  folder whose only entries are opened exclusively by the system (a
  pagefile-like file) is told "in use", which the member cannot fix by
  closing a program; a member folder granted to the runners "this
  folder only" (no inheritable grant) is "not openable" for every run
  in it; files an earlier run created there carry that run's logon SID
  and may be denied to the next run; a folder whose listed entries are
  all reparse points none of which can be held (0.1.8; "in use" when
  one tried was busy), or all of unmeasured classes, or links on a file system other than NTFS,
  is "not openable", whose text (check the permissions) may not fit
  that case. An empty listing on
  a folder that is not a drive's root (`X:\`; elsewhere `.` is always
  listed) is not taken as empty: it refuses as "the start", fail
  closed, and so does an empty volume mounted only in a folder. The member-folder grant design
  must give the runners' rights inheritably to existing entries
  (question 1). The report gives the held entry's
  kind (0.1.8: or `link`), handle value and file id, or the reason none is held (empty,
  or not listable), and the service
  refuses a report that gives neither, a reason that contradicts the
  report's listability, "empty" for a
  listing the report does not say was read to its end (its
  `cwd_list_ended`), or (0.1.8) "only reparse points" in any report; the entry's name, which `status` shows, is the
  last element of the final path the service reads through its own
  duplicate at check (1), not a name the launcher claims. It puts that handle into
  the suspended program with its own three rights (`FILE_TRAVERSE` or
  `FILE_READ_DATA`, with `FILE_READ_ATTRIBUTES|SYNCHRONIZE`; 0.1.8: a
  link with `FILE_READ_ATTRIBUTES|SYNCHRONIZE` only; not
  `DUPLICATE_SAME_ACCESS`, not inheritable) and reports its value and
  the entry's volume serial number and file id. While that handle is open, nobody can
  delete, rename or POSIX-delete the entry, so the folder cannot be
  emptied, and so no junction or symbolic link can be set on it, and it
  cannot be renamed (measured on NTFS in #89, 30 runs per variant, against an
  elevated administrator with the symbolic-link privilege, about 500,000
  attempts each: 0 during the run with the hold, against 30 of 30
  without it; ReFS is not measured). The service duplicates it out of the program at check
  (1), with `cwd`'s, and keeps it until the run's end, so the hold does
  not rely on the program. **The cost:** during the run nobody can
  delete, rename or replace that entry, the member and the program
  included (Windows says it is in use): an exclusive open of it, a save
  that replaces it by rename (an atomic save) and a tool step that
  deletes and rebuilds it fail for the whole run; a write through a
  shared open is not refused. The order above keeps this to entries
  tools seldom replace. **A folder with nothing to hold** (empty or not
  listable; 0.1.8: a folder of only reparse points holds a link of a measured class once the code that holds links is merged (0.1.23), and otherwise, or until then, is refused; someone who can delete every entry
  can force the first, and could already empty the folder; a folder
  with entries none of which can be held is refused above, GC #24385)
  gets no hold: the report says so, and it keeps the
  checks below and the residual stated after them (owner decision a,
  #24192). The loader's inherited-folder handle tag, the other
  prevention measured under owner decision b, does not hold (30 of 30
  started in the junction's target) and is not used.
  **The checks (owner decisions a, GC #24013, and b, #24113; design,
  measured where stated).** (1) **Before the resume**, after the last
  hive check and before a `file` secret's grant and the resume, the
  service duplicates the held handle out of the program (by the reported
  value, with `PROCESS_DUP_HANDLE` and `DUPLICATE_SAME_ACCESS`, so
  `FILE_TRAVERSE|FILE_READ_ATTRIBUTES|SYNCHRONIZE`) and reads through
  it: `FileAttributeTagInfo` with no `FILE_ATTRIBUTE_REPARSE_POINT`, the
  final path equal to the reported one (exactly, with check (2)'s
  flags), and the volume serial number and file index equal to the
  report's; for a held entry (above) it duplicates the entry's handle
  the same way and requires its volume serial number and file id equal
  to the report's and its final path's parent equal, exactly, to
  `cwd`'s, and (0.1.8) its kind as the 0.1.8 paragraph above says. It does not open the folder by its path: the service's own
  account has no right on a member folder (AGENT-PLAN §4.9); it holds
  this duplicate, and so the folder, until the run's end, and closes it
  in the slot's cleanup. An in-place junction is set on the held folder
  itself, so it shows through the handle (design, to be measured); a
  folder above cannot become a junction or mount point while it holds
  `cwd`, since both need an empty folder, and the hold stops renames
  (measured one level up, on NTFS; further up and on ReFS inferred). It
  also reads the program's working-folder slot and requires it null
  (design, to be measured: a process created with its working folder
  given has none). A failure refuses the run as "the resume", and the
  program is never resumed; an `env` or key-file secret has by then
  reached the launcher, and the key file is removed at the run's end as
  §2 says. A change made after this check wins the race (388 of 388,
  measured), so it catches only one made earlier. (2) **After the
  resume** the service reads the program's working-folder handle (the
  process parameters' `CurrentDirectory.Handle`, through
  `NtQueryInformationProcess` and `ReadProcessMemory`; for a 32-bit
  program, the 32-bit process parameters (`ProcessWow64Information`),
  since its native ones name another folder, measured in #87),
  duplicates it with access 0, requires
  `GetFileType` to be a disk file, and compares its final path
  (`GetFinalPathNameByHandleW`, `FILE_NAME_NORMALIZED|VOLUME_NAME_DOS`
  on both sides) with the held folder's **exactly**, case included: both
  come from the same folder, and ignoring case would pass a junction to
  a sibling folder differing only in case under a case-sensitive parent
  (the access-0 queries: design, to be measured). It accepts only a
  value that is not null and not the held handle's, and reads until the
  loader has set it. A match says only where the program was when the
  service looked, not where the loader started it. One deadline of 2 s
  covers the whole check, and the decision is made once: the reads and
  the query run on a worker; at the deadline another thread ends the
  job and the run is refused even if the worker later succeeds (a
  result counts only if it was complete before the deadline; one
  complete but not yet handed over may be refused, fail closed). Ending
  the job usually frees a query the program has blocked, but a worker
  may stay blocked, and ending the job may itself fail: the run is
  refused either way, the program is reported ended only once the job
  is confirmed down, and the slot is used again only once the worker
  has returned and closed its handles (it stays out of use until then,
  and `status` says so). A mismatch, a failed read, no
  handle within 2 s, or a program that has exited before the read (told
  apart by its exit state): the service ends the job (the program and
  everything it started) and refuses the run as "the resume". Such a
  program has run, for up to the 2 s, or to its end, with the secret:
  `status`, the Event Log and the run's result to the agent say it was
  started and then ended (or had exited), with its exit code, once the
  job is confirmed down (until then that it was started and its end
  is pending, with cleanup pending), and its
  output is discarded; the member sees AGENT-PLAN §11's "A program
  stopped just after it started" (owner approval GC #24165), not "The
  program could not be started safely". It
  caught 392 of 392 within 1.6 ms of the resume in #88, on an idle
  runner; the bound is the deadline. A `stdin` secret is written only
  after this check has passed, never on a refusal. (3) **At the run's
  end** the service reads the held folder's attributes once more through
  the duplicate it kept from check (1). If the folder is a reparse point
  then, `status`, the Event Log and the run's result say so (AGENT-PLAN
  §11's "The working folder became a link", GC #24165) when its reparse
  tag is a name surrogate (a mount point, a symbolic link, and the like:
  a tag that redirects); another tag (a cloud-file placeholder,
  when the binaries see it (0.1.8, measurement (b)), or
  deduplication) is reported by its tag without that text. Such a
  non-redirecting tag can be set on a folder that is not empty, so the
  entry's hold does not prevent it; it does not redirect the folder's
  path; a junction set and removed
  again during the run is not seen, and a failed read is reported as not
  checked. These checks guard a program against a third party, not
  against itself: the program sets its own working folder and could make
  check (2) pass or fail at will, which gives it nothing it lacks. Check
  (2) can also refuse an honest run: a program that changes its working
  folder (`git` run from a subfolder, `cmd /c cd`) or exits before the
  service has read it, which has no bound under load, fail closed. For
  these reads the service's entry on the program's process list grants
  `PROCESS_VM_READ` and `PROCESS_DUP_HANDLE` as well (0x101051, below;
  design, not measured with that entry); `PROCESS_DUP_HANDLE` gives the
  service, which is trusted, full use of the program's handles, so it is
  not least privilege.
  **The residual (owner decisions a and b, #24013, #24113, #24192).**
  With an entry held, from check (1) on `cwd` cannot become a junction
  or a symbolic link for the whole run, and the checks are a second
  line (0.1.8: for an entry in a cloud sync root that the binaries see
  as ordinary, not measured; measurement (b)). The residual is for a folder with nothing to hold (empty or not
  listable; 0.1.8: no longer one of only reparse points; a folder with entries none of
  which can be held is refused, GC #24385) and for the time before the
  entry's hold, which check (1) covers. Someone who may set a reparse
  point on such a folder (`FILE_WRITE_ATTRIBUTES` or `FILE_WRITE_DATA`
  on it), or who can empty it before the hold and then do so (on a
  shared member folder: the other slot's run, the member's own account,
  or a leaked-password logon of the runner; on a run's own `work/`, only
  an administrator), can turn it into a junction. Before the start, the
  program runs in the junction's target, with a `file`, `env` or
  key-file secret in hand and the loader searching the target for
  libraries, until check (2) sees it and ends the run (2 s at most;
  about 2 ms measured); a junction check (2) does not see (the program
  having changed its folder first, or the junction set after the read)
  affects the whole run as below. During the run, nothing stops it in
  such a folder: from then on the program's children and everything that
  goes by the folder's path work in the junction's target for the rest
  of the run, with the run's secret already in hand (a `stdin` secret
  only once check (2) has passed), reading its configuration and
  libraries from there before anything is written; check (3) reports it
  if it is still there at the run's end. Where the folder's list lets
  the same people add files to it, as a share does, they can already
  plant files there, the steering residual of §6, so it adds no new
  person, only a folder outside the approved entry; a member-made list
  that grants attribute writes without adding files adds that person
  too. VAULT-MESSAGING §10.11's "nothing can be swapped between the
  check and the use" holds on POSIX, and on Windows only with an entry
  held; its erratum follows (GC #24162). The ancestor rule of AGENT-PLAN
  §4.9 applies to the launcher's walk: a folder above `cwd` the runner
  may not open is passed over; a junction or symbolic link there changes
  the final path and is refused, but a mount point there, or a reparse
  tag that does not rename (a cloud-file placeholder), is not seen, and
  the final-path compare there ignores case, so a case-sensitive parent
  can hide a junction to a sibling folder differing only in case
  ((0.1.20) for a member folder the service then compares with the entry
  and the share with case, AGENT-PLAN §4.9, and refuses such a sibling
  in an element of either). A
  folder above `cwd` contains `cwd`, so it is not empty and cannot
  become a junction or symbolic link while the hold stands (refused on
  `cwd` itself in #89; above it, inferred).
  **The program's process and
  first thread get their lists at creation:** the process's in
  `lpProcessAttributes`,
  `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x101051;;;<service>)(A;;0x100000;;;OW)`,
  and the first thread's in `lpThreadAttributes`,
  `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x100802;;;<service>)(A;;0x100800;;;OW)`,
  so no other logon of the runner can open the first thread beyond
  `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (§2: information
  only). Measured: an earlier logon was refused `THREAD_RESUME` on the
  program's first thread, and the service's resume saw a suspend count
  of 1 (at 915199b, before lists at creation, an earlier logon had
  resumed it before the service's checks). The service gets
  SYNCHRONIZE, QUERY_LIMITED_INFORMATION and TERMINATE (0x101001) on
  the process, with (0.1.7) `PROCESS_VM_READ` and `PROCESS_DUP_HANDLE`
  for the working-folder checks before and after the resume (0x101051) and
  SYNCHRONIZE, QUERY_LIMITED_INFORMATION and
  THREAD_SUSPEND_RESUME (0x100802; it needs 0x2 to resume the thread)
  on the first thread. The program token's default access list, set by
  the launcher on the restricted token before `CreateProcessAsUser`,
  never added after start, grants that run's logon SID and SYSTEM
  (full: `GENERIC_ALL`, mapped per object type), the service's SID
  0x101001, Administrators 0x8 (§2: so the tokens of the program's
  descendants give the elevated sweep `TOKEN_QUERY`) and `OWNER
  RIGHTS` 0x100000 (SYNCHRONIZE only). It applies to the program's
  later threads (where 0x101001 gives the service `THREAD_RESUME` and
  `THREAD_TERMINATE`; THREAD_SUSPEND_RESUME, 0x2, is not given through
  the default list, since 0x2 on a process is CREATE_THREAD) and to
  objects the program creates without an access list; that is
  harmless. **Said plainly:** measured on this path with `OWNER
  RIGHTS` 0x101000 in that list (the probe's), any logon of the runner
  can open the program's process for
  `PROCESS_QUERY_LIMITED_INFORMATION` (`OpenProcessToken` on it is
  refused, measured at 915199b); 0x1000 on a thread is `THREAD_RESUME`,
  so later threads were open to resume too (inferred from the mask);
  0x100000 removes both (design; #77 round 5b item 22). If the service
  needs the query-limited open of the program, it holds it through its
  own entry (0x101001). The program token's own access list is set by
  the launcher on the restricted token before `CreateProcessAsUser`,
  exactly
  `D:P(A;;0xf01ff;;;SY)(A;;0xf01ff;;;<logon SID>)(A;;0x8;;;OW)(A;;0x8;;;BA)`
  (`TOKEN_ALL_ACCESS` to SYSTEM and the logon SID, `TOKEN_QUERY` to
  `OWNER RIGHTS` and to Administrators), and **read back per run** from
  the program's actual primary token: with the program still
  suspended, the launcher opens that token through the logon SID's
  entry for `READ_CONTROL|WRITE_DAC`, reads its list and, if it is not
  exactly this list, sets it there; if that fails, the run is refused
  as "an access list" and the launcher does not report the program;
  the result is in its report (design). An A3.10c test checks that
  git's `safe.directory` ownership check and node's `os.userInfo` work
  under it.
  (d) **The report.** The launcher reports the program's process and
  thread ids and the run's logon SID, read from its own token's groups
  through the handle it opened before its lock, to the service, and
  **exits**. **For an `env` secret and for the runner-owned key file
  (§2) only,** before it starts the
  program it reports its logon SID and the results of its steps so far
  and waits; the service compares the SID with the token's, (0.1.20)
  decides on the working folder (below), runs the
  hive check before the pipe write (§2 step 6), and writes the value
  to the secret pipe, once, only if that early report shows every
  step succeeded, the SID matched, the folder was accepted and that
  check passed, then closes the pipe,
  before the program's resume; for `env` the launcher builds the
  program's environment block with it, and for the key file it writes
  the file in `key/` with its list (§2) before the program exists; then
  it starts the program and wipes its copy (§2 says plainly where the
  value is). The service waits for the
  launcher's exit, reads its exit code through the launcher's creation
  handle, then closes every handle it holds to the launcher's process
  and threads and (0.1.9) the report and secret pipes, and **confirms
  the launcher gone** (§2 step 9; a launcher still there at the end of
  the 2 s refuses the run, and the program is never resumed), then, for the runner-owned key file, makes the `key/`
  entry removal (§2), and **waits until the job's
  process list is exactly the program** (a belt: the GUI-subsystem
  launcher has no conhost). **The service resumes the program only if
  that exit code, read before the handle is closed, is 0.** Who could
  forge a 0: only a holder of a launcher handle with `PROCESS_TERMINATE`
  (`TerminateProcess(…, 0)`); on this path that is SYSTEM, the
  service and an administrator holding `SeDebugPrivilege` (trusted
  here), and nobody outside the run (an earlier logon is refused
  every open, measured; the program holds the logon SID the
  launcher's lists grant, but it is suspended until the launcher is
  gone, and once gone the launcher cannot be opened, measured). Then,
  in this order: it compares the reported logon SID with the one it read from
  the token; it checks `GetProcessIdOfThread(th) == pid`,
  `IsProcessInJob` and the program's image
  (`QueryFullProcessImageNameW`, measured possible) against the pinned
  file; it runs the last hive check (§2 step 6; any other result
  refuses the run); (0.1.7) it checks the working folder through the
  held handle (§3 (c) (1), "the resume"); **then, for a `file` secret, as the last step before its
  `ResumeThread`,** it adds the SID's entry to `secret/` and its file
  (or writes the file then; §2); then it resumes the program; for a
  `stdin` secret it writes the program's standard input only after
  that resume and (0.1.7) the working-folder check after it (§3 (c)). The service's own read of the image decides; the
  launcher's check is a pre-check. **Output:** the service creates the
  standard pipes and passes them to the launcher as its standard
  handles ((a)); the launcher passes them in the program's handle
  list; with `DETACHED_PROCESS` there is no console, and no conhost
  exists while the program runs (measured on the seclogon path,
  vettid/vettid-agent#60: the job holds only the program, and output
  from the launcher and the program reaches the service after the
  launcher exits; to be re-measured on this path).
  **The working folder is decided by the service** (0.1.20;
  vettid/vettid-agent#181): the reported final path must be in the
  folder the run may start in (its `work/`, or for a member folder the
  entry and the share of AGENT-PLAN §4.9), and for a read-only run the
  `AccessCheck` ((e)) must be reported as made and as finding no right.
  It is decided on the early report where there is one, before the value
  is written, so a run refused there never has its secret in the
  launcher; and for every run on the final report, before the
  program is resumed. For an `env` secret and the key file a
  refusal on the final report, or by §3 (c)'s check before the resume,
  comes after the hand-over to the launcher; the program is still never
  resumed. (A `file` secret's grant and a `stdin` value come after
  both.) A final report that differs from an accepted early one in the
  path or the read-only result refuses the run as "the launcher's
  report". **Said plainly:** the early decision rests on the launcher's
  report, made as the runner; the service's own reading of the folder,
  through the program's handle (§3 (c) (1)), comes only after the
  hand-over. And an operator's `--run-env` values and the request's
  `env` are in the launcher's environment from its creation, before
  either report; only the secret waits for the decision.
  (e) The read-only folder check (`AccessCheck`) uses the program's
  token, not the launcher's.
  (f) **Order in the launcher.** After its token lock,
  `OpenProcessToken` on itself is denied (measured by
  vettid/vettid-agent#60), so it opens its token handle **before** the
  lock, with exactly the rights its later steps need:
  `TOKEN_DUPLICATE|TOKEN_QUERY|TOKEN_ASSIGN_PRIMARY|TOKEN_ADJUST_DEFAULT|WRITE_DAC|READ_CONTROL`
  (`CreateRestrictedToken` and `CreateProcessAsUser`, the restricted
  token's handle having the same rights as the handle it is built
  from, so the program token's default and own lists are set through
  it; the read of its logon SID; and the token's lock; the default
  list of §2 step 4, with the logon SID's entry, lets the launcher
  start, measured, round 5d; this open's exact rights are design,
  not measured). The order (0.1.6, design): open its
  token handle; read its logon SID; lock its token; build the restricted
  token; set the program token's default list and own list on it; open
  and hold `cwd` and (0.1.7) one entry in it ((c)); (0.1.20) for a
  read-only run make the `AccessCheck` of (e) on the restricted token;
  for an `env` secret or the runner-owned key file (§2), report its
  logon SID, (0.1.20) the folder's final path and the read-only result,
  and receive the value ((d)); for the key
  file, write it in `key/` with its list; start the program
  suspended, with its process and
  first-thread lists; check with `AccessCheck` that the program's
  token is granted the duplicate's three rights on the folder (a
  refusal being "an access list") and duplicate the held folder's
  handle, and the held entry's if one is held, into it ((0.1.7),
  above), a failure being "the start"; read back the
  program's actual token list and
  set it if it differs ((c)); report; exit. The launcher's threads
  grant the logon SID (§2 step 4), and a dead thread object kept by
  any handle holder can still be opened by its id, with an
  impersonation through it falling back to the launcher's primary
  token (measured, round 5d s1). That is closed by the service, not
  by the launcher: no handle to the launcher outlives the service's
  close, and the program is resumed only after the launcher is
  confirmed gone (§2 step 9). The earlier design, in which the
  launcher's last act rewrote its own threads' lists, is withdrawn:
  the launcher cannot run without the logon SID's entry on its
  default list (round 5d), and removing it from its process or
  first-thread list alone left its later threads open to the program
  (round 5d). **The launcher's conhost (0.1.3;
  measured by vettid/vettid-agent#60 at 380958b, on the seclogon
  path):** with `CREATE_NO_WINDOW` the launcher had a conhost holding a
  copy of its unlocked token. **Design (the lead's call):** the launcher
  is a **GUI-subsystem executable, built with `-ldflags -H=windowsgui`**
  (not a patched binary, which would break an Authenticode signature).
  It has no console and no conhost (measured with an equivalent
  subsystem-2 binary), and the handoff, the resume, the output and the
  report work the same (measured then). Fallbacks, if ever needed:
  `FreeConsole` ends the conhost at once (measured), or the launcher
  locks the conhost's process and token (measured). **The belt (keep):**
  the service resumes the program only once the job's process list is
  exactly the program. **The report channel (the lead's call, with the
  tightening):** a per-run named pipe the service creates after the
  logon and before the launcher: a random name of at least 48 bits,
  `FILE_FLAG_FIRST_PIPE_INSTANCE`, one instance,
  `PIPE_REJECT_REMOTE_CLIENTS`; its name is on the launcher's command
  line. It is created with a protected access list granting the
  service and **that run's logon SID** only (0.1.6; before, the
  runner's SID), the logon SID with write-only rights
  (`FILE_WRITE_DATA|SYNCHRONIZE`; no `FILE_CREATE_PIPE_INSTANCE`, 0x4).
  The service checks that `GetNamedPipeClientProcessId` equals the
  launcher's process id, and the launcher opens the pipe with exactly
  `FILE_WRITE_DATA|SYNCHRONIZE` and
  `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`, never
  `GENERIC_WRITE`: on a pipe GENERIC_WRITE includes 0x4
  (FILE_APPEND_DATA, the same bit as `FILE_CREATE_PIPE_INSTANCE`),
  which the entry withholds, so the open would be refused. The
  launcher reports through it the `cwd` final path and whether it is
  listable, its token lock's result, and the program's process and
  thread ids (these four measured on the seclogon path, #60), the
  read-only `AccessCheck` result and the image's volume serial number
  and file index (§4.9), the run's logon SID, the result of each of its
  steps (the program token's own list and its read-back, the program's
  process and first-thread lists, and (0.1.7) the duplicate of the
  held folder's handle, its value in the program and the folder's
  volume serial number and file index, and the held entry's kind,
  handle value in the program, volume serial number and file id, or the
  reason none is held, and whether the listing was read to its end;
  the entry's name is read by the service, §3 (c)); for an `env` secret or the
  runner-owned key file its logon SID, (0.1.20) the folder's final path
  and the read-only result come first, before the program starts ((d)). Measured on the seclogon
  path with the runner's entry (#60): another runner and a plain local
  user were refused both read and write. The rest is design. The
  report is a claim: the service verifies the ids through the job,
  `GetProcessIdOfThread`, the creation time and the image, and the
  logon SID against the token's. The standard handles are the
  program's alone. **The secret pipe (for an `env` secret and the runner-owned key
  file only;
  design):** a second per-run named pipe the service creates after the
  logon and before the launcher, written only by the service and read
  only by the launcher: a random name of at least 48 bits on the
  launcher's command line, `FILE_FLAG_FIRST_PIPE_INSTANCE`, the server
  end `PIPE_ACCESS_OUTBOUND`, byte mode, one instance,
  `PIPE_REJECT_REMOTE_CLIENTS`, **created with a protected access list**
  (never the default) granting the service and that run's logon SID
  `FILE_READ_DATA|FILE_READ_ATTRIBUTES|SYNCHRONIZE`, nothing else; no
  entry is added later. The launcher opens it with exactly that and
  `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`. The service checks
  `GetNamedPipeClientProcessId` against the launcher's id, and sends
  the value only if the launcher's early report shows every step
  succeeded, the SID matched, (0.1.20) the folder was accepted and the
  hive check before the pipe write passed ((d)). After its one write the service
  closes the pipe, before the program's resume (the program holds the
  same logon SID). The value is kept only in buffers that are wiped
  after use, in the service and in the launcher (in Go, never in a
  `string`). The pipe is not in the program's handle list. An A3.10c
  test reads the pipe's list back as created. **Failure handling (the
  lead's call):** the launcher never starts the program unless its
  token lock and the program token's own list succeeded, and never
  reports the program unless the read-back of the program's actual
  token list succeeded (a failure is "an access list"); the program's
  process and first-thread lists are given in `CreateProcessAsUser`
  itself, so if they cannot be set the program is not created; and it
  reports each result. On
  any failure, or on a timeout, the service terminates the job, confirms it empty and closes it
  (which kills everything in it), removes the station entry and the desktop,
  and refuses the run with the NEW §11 text "The program could not be
  started safely (<step>)."; `status` and the Event Log name the step.
  **Which step is named:** a failed step the launcher reported, by its
  name, first; with no report at all, "the launcher's report"; a
  success report followed by an exit code other than 0 (a crash or a
  kill), "the lock"; a launcher not confirmed gone (§2 step 9), "the
  lock". The failures covered:
  the launcher's token lock or an access list failing; the restricted
  token or `CreateProcessAsUser` failing; the launcher exiting without
  a report; ids that fail `GetProcessIdOfThread`, `IsProcessInJob` or
  the image check; the job not coming down to exactly the program
  within 5 s; `ResumeThread` returning a count other than 1; (0.1.7)
  the held folder's handle or the held entry's not duplicated into the
  program, a working folder with entries none of which can be held
  (busy, denied, or a mix; GC #24215, #24385),
  a listable folder that could not be listed, a report naming neither a
  held entry nor a reason, or the working folder failing the check
  before or after the resume (§3 (c)); the
  program token's own list (set or read back), or the program's process
  or first-thread list failing; (0.1.20) a reported final path outside
  the folder the run may start in,
  or a read-only check that failed (§3 (d); "the working folder" for a
  run in `work/`; the texts of AGENT-PLAN §4.9 for one in a member
  folder), or one not reported, or a final report that differs from the
  early one ("the launcher's report");
  the reported logon SID differing from the token's (the service
  removes the grants it made and closes the
  job; if a grant's removal fails, the slot's cleanup removes the
  folders, and the slot stays out of use if that fails); the grant to
  the secret (or its writing) failing; for an `env` secret or the key file, the
  launcher's early SID report missing or mismatched, the secret pipe's
  client not being the launcher, or the value's write failing; the
  launcher's write of the runner-owned key file failing; the
  runner's hive found loaded, or any result other than not found,
  at the hive check before the secret-pipe write or the last one
  (refused with the hive's own text, owed); the `key/` entry removal
  failing; the launcher's exit code other than 0; the launcher still there 2 s
  after the service closed its handles and the report and secret
  pipes (0.1.9), its creation time unreadable, or
  another failed open, access denied included (§2 step 9). Then the slot goes through its
  usual cleanup. **The setup steps before the launcher starts (the
  lead's call):** the job with its UI limits, the desktop, the station
  entry, the output pipes, `LogonUser` (§11's sign-in text), the
  token's logon SID (failing, or not exactly one `S-1-5-5-x-y` entry),
  the token's default list, a grant to a run folder, `key/`'s
  creation (for the runner-owned key file), the report pipe
  (its creation, or a client process id that is not the launcher's),
  the secret pipe for an `env` secret or the runner-owned key file,
  the check that the runner's hive is not loaded (refused with its own text, owed to the owner,
  not with this one), `CreateProcessAsUser` of the
  launcher (which carries its lists and its job), and its place in
  its job (`IsProcessInJob`). A
  failure in any of them refuses the run with the same NEW text,
  naming the step, and whatever was made is removed. **The step names
  (0.1.6):** each maps to a `<step>` name already in AGENT-PLAN §11's
  approved entry, and no new member text is added, except "the working
  folder in use" and "the working folder not openable" (0.1.7), which
  show AGENT-PLAN §11 "Working folder in use" and "Working folder not
  openable" in place of that text (owner decisions a, GC #24215 and
  #24385): the token's logon
  SID (or not exactly one), the token's default list, a run folder's
  grant, `key/`'s creation, the `key/` entry removal, the program token's own list (set or read back) and the
  secret's grant are "an access list"; the launcher's token lock, an
  exit code other than 0 after a success report, and a launcher not
  confirmed gone are "the lock"; a failed `CreateProcessAsUser`, the
  service's of the launcher or the launcher's of the program, each
  carrying its lists, is "the start", and so are the secret's writing
  and, for an `env` secret or the key file, the secret pipe's
  creation or client check, the value's write, and the launcher's
  write of the runner-owned key file, and (0.1.7) the duplicate of
  the held folder's handle or (0.1.7) the held entry's into the program; the folder duplicate's
  `AccessCheck`, and an entry's `AccessCheck` that fails (not a denial,
  which passes the entry over), are "an access list"; a listable folder
  that could not be listed is "the start"; every entry held open by
  someone else, or entries none of which can be held with one or more
  so, is "the working folder in use", and entries all denied to the
  program's token are "the working folder not openable" (0.1.7, owner
  decision a, GC #24385; AGENT-PLAN §11 "Working folder not openable",
  shown in place of the safe-start text like "in use"); the working-folder
  checks before and after the resume, a non-null slot, a missing `cwd`
  file id or handle value, and a held entry whose ids or parent do not
  match or a report naming neither an entry nor a reason (§3 (c)) are
  "the resume"; the
  launcher's place in its job is "the job
  with its assignment and UI limits"; the SID mismatch, early or late, is "the
  launcher's report". If removing the 0x20060 station entry or closing
  the desktop after a run fails, the slot stays out of use and
  `status` names it.
  Every handle the connector creates is non-inheritable, but for the
  three duplicates of (a), inheritable for the one call. Measured
  (0.1.3, the seclogon path, under the lists of that time): the
  launcher builds the restricted token and starts the program on it
  with no privilege; the program runs as exactly the runner, and git,
  node, npm (through `cmd.exe`), ssh and python run as the program.
  Under the final folder lists of §2 (wbl, measured at 6b5cfab and
  7c06a7d), git, node and Python (`tempfile.mkdtemp` included) work,
  and `ssh -i` works with a key file owned by the runner's user SID
  (measured with a probe program writing it; the runner-owned key file
  the launcher writes is design, §2); a key
  owned by the service is refused. The secondary-logon service is no
  longer used for runs, so the installer neither needs nor checks it.
  A runner that cannot sign in is refused with AGENT-PLAN §11's
  sign-in text, its reason named by Windows error number: 1385 (the
  batch sign-in right is missing; the owner approved its wording, a
  on GC #22441), 1330 the password expired, 1909 locked, 1326 the
  password is wrong, 1907 the password must be changed, others (1058
  among them) by the "Windows error <number>" form; 1385 and 1907 were
  measured through seclogon, and `LogonUser` is documented to return
  the same numbers; to be re-measured in #77. **The runners' rights
  (0.1.6):** each runner is granted `SeBatchLogonRight` (the lead's
  call under #22326 a; measured: the batch logon works with it) and
  denied console logon (`SeDenyInteractiveLogonRight`; **the owner's
  a on GC #22440**, which partly supersedes the console allowance of
  #15936), RDP logon (`SeDenyRemoteInteractiveLogonRight`) and
  network logon (`SeDenyNetworkLogonRight`); `install` grants the
  right and the three denies, and uninstall removes them. The console
  deny also refuses `runas` (an interactive logon). A batch logon is
  not affected by it (design; #77 confirms that the batch logon and
  runs work with the deny in place and that a console or `runas`
  logon of the runner is refused). **Said plainly:** the batch right
  also lets a leaked password make a batch logon, or register a batch
  or S4U task as the runner; task creation from a run stays closed by
  the deny entry of §2, re-measured with the right granted.
  `install` checks the effective batch right; the denies are
  re-checked only by the elevated `status` and at install and upgrade
  (an administrator can read LSA rights; the service cannot:
  `LsaEnumerateAccountRights` returns STATUS_ACCESS_DENIED, 0xC0000022,
  measured by vettid/vettid-agent#60; not measured: a network-logon
  attempt with the runner's password should fail with 1385, and RDP
  denial cannot be checked that way). Their passwords are random, meet
  the local complexity policy (`install` checks it) and never expire.
  (0.1.11, as vettid/vettid-agent#100 built the operation and the
  service's side; plain install and upgrade have shipped, A5.5 parts 4 and 7) The installer
  hands both passwords to the running service by the elevated
  `runners` operation (an administrator only; its answer holds no
  password). The service seals each under its own DPAPI and keeps both
  as one generation, in one durable write, in a folder only SYSTEM and
  the service reach (`runners\` in its state folder): a new pair
  replaces both, never one without the other, and is never shown or
  logged. Every logon with a stored password, at the service's start
  and at each run, is made only after its attempt mark for that slot
  and generation is written durably. Once a logon is refused as wrong
  or for a reason the service does not know, or its answer is lost (a
  crash leaves the mark), that password is not tried again in that
  generation, so the service never walks a runner into its lockout. A
  success, or a refusal that does not last (locked out, disabled,
  expired), clears the mark; such a refusal keeps the slot out of use
  for that start only. A
  new pair takes effect at the service's next start: storing one does
  not by itself put a refused slot of the running service back in use. A
  process that guesses a password can lock a runner, a denial of
  service only; `status` says the runner is locked. **Said plainly:**
  the launcher's token has BATCH, CONSOLE LOGON and LOCAL and no
  INTERACTIVE (measured); the program's has BATCH and LOCAL, CONSOLE
  LOGON deny-only, and no INTERACTIVE (design). Windows' default
  DCOM launch for "Interactive User" servers (a cross-session path to
  the member's session), and anything else granted to Interactive
  users, is closed to both by the group's absence (measured on the
  seclogon path with INTERACTIVE deny-only in the program; on this
  path inferred, to be re-measured in #77). **It does not close every
  such server (measured):** a class with the machine's default launch
  permission is refused (0x80070005), but a class whose launch
  permission grants Authenticated Users, Everyone or Users passes the
  launch check (0x80080005, measured); treat it as launchable, as the
  Interactive User, in the member's session. Under the 0.1.3 list the
  program could read the launcher's token groups through TOKEN_QUERY
  (inferred, not measured), which is information only; on this path
  the launcher's lists grant the program's logon SID, but the program
  stays suspended until the launcher is confirmed gone (§2 step 9),
  after which the launcher and its token cannot be opened (measured,
  #77 round 5e). No VettID access list uses
  Interactive users to mean the member. **The BATCH group:** every
  token of a run now carries BATCH, and what BATCH is granted on a
  machine (files, services, COM classes) is not examined; so the
  README's "Do not give the group 'Interactive users' access to
  anything you want kept from runs" gets a counterpart for the group
  "Batch" (the wording is owed to the owner; none written here). A
  batch logon as a runner with a leaked password (the only sign-in
  left to it) reaches what any standard local account reaches, the
  pairing's shares, what a run locks with its own explicit list
  under wbl (Python's private folders, explicit-list files and the
  runner-owned key file while it exists, as their owner; §2, the
  owner's choice #23526) and, while it is loaded by such a
  logon, the runner's hive, which the service's checks catch
  for a run not yet resumed (§2); it does not reach the run's
  desktop or station entry (they grant the run's logon SID), the
  connector's keys or anything else of a run's: it is a new logon with a new
  logon SID, and the launcher and program grant it nothing (§2). The
  service cannot see such processes (0.1.6), so they do not keep the
  slot out of use; the elevated `status` finds and ends them (§2).
  Denying network logon blocks loopback NTLM as the runner
  (`\\localhost` shares, WMI over the network). The logon audit is
  documented to show type 4 (batch) logons for runs (not measured).
  Its profile is never loaded by a run (§2): resetting a profile and
  its registry hive needs an administrator. Each run gets
  its own **desktop in the service's window station** (measured: the
  connector's virtual account cannot create a window station; access
  denied, and a create with a null name returns the service's own).
  The run's entry on that station (for its logon SID, above) is **0x20060** (READ_CONTROL,
  WINSTA_ACCESSGLOBALATOMS, WINSTA_EXITWINDOWS), the measured minimum
  (0x37F, 0x2003A and 0x2005A fail), removed after the run; it is never
  0xF037F, which would give WRITE_DAC and WRITE_OWNER on the shared
  station. **The service adds and removes each run's station entry
  under one lock, and never saves and restores the station's access
  list (0.1.6):** measured by vettid/vettid-agent#77, concurrent edits
  lost and left entries, and a save-and-restore around one run drops
  the entry of a run still going. The job's UI limits stop clipboard,
  atom and handle sharing. The per-run desktop's access list is SYSTEM,
  the service's SID, and that run's logon SID (0.1.6; before, the
  runner's SID), with that entry
  exactly 0x83 (DESKTOP_READOBJECTS, DESKTOP_CREATEWINDOW and
  DESKTOP_WRITEOBJECTS; measured by vettid/vettid-agent#60 at 380958b
  as the narrowest that lets user32 and ole32 initialize: without
  READOBJECTS or WRITEOBJECTS user32 fails, and without CREATEWINDOW
  ole32 is refused; no standard right is needed, and HOOKCONTROL,
  JOURNALRECORD, JOURNALPLAYBACK, ENUMERATE, CREATEMENU and
  SWITCHDESKTOP are never granted). The desktop is closed after the
  run, and the connector creates no windows on the shared station.
  **Window messages (said plainly):** if the desktop and the station
  entry granted the runner's SID, a process of the runner outside a
  job could join the run's desktop and exchange window messages with
  the run's windows, same user and integrity, with no UIPI between
  them (inferred, not tried). So both grant **the run's logon SID**
  instead, made after `LogonUser` and still before any process of the
  run exists (measured, #77 round 5b item 25, #22492: user32 and ole32
  start in the launcher and its program, and an earlier logon of the
  runner is refused the station and the desktop). Without a desktop, programs that
  load user32 fail at start (0xC0000142). `lpDesktop` is never null:
  for `CreateProcessAsUser` a null desktop would put the launcher on
  the service's own desktop (documented, not measured). Without a
  loaded profile, the run's `HKEY_CURRENT_USER` falls back to
  `.DEFAULT`, and programs that use it, or ask Windows for their known
  folders rather than reading the variables, may fail; #77 round 5b
  item 23 measures what common tools do, and until then such programs
  are noted as possibly unsupported.
  POSIX: starting a process as another user needs root, which the
  connector never holds. On both Linux and macOS a small **run helper**
  does it: a root service installed with the connector, listening on a
  root-owned socket that only the connector's account may open (peer
  uid checked). The connector passes it, over `SCM_RIGHTS`, the
  program's sealed copy (Linux, the memfd of AGENT-PLAN §4.9; macOS,
  the copy's descriptor), the run's standard streams and the secret's
  descriptor; the helper starts the program as the slot's runner uid in
  its own session, and reports its exit. It takes no path, no
  environment and no argument it does not pass on unchanged, and never
  starts anything as root. It reads the runner uids from root-owned
  configuration, never from the connector; it resets supplementary
  groups, sets `no_new_privs`, and starts the program with only the
  environment the connector built (AGENT-PLAN §4.9), nothing of its
  own. On macOS, which has no `fexecve`, the connector's copy of the
  program goes into a root-owned folder of that run that the helper
  makes, and the helper starts it from there.
- **Where a run's files live.** A run's `work/`, `tmp/`, `secret/` and,
  for the runner-owned key file on Windows, `key/`
  folders, and on macOS its program copy, are never in a folder the
  member's account can read, and are removed when the run ends.
  - On POSIX the run helper makes them, under a run root of their own
    (0711, owned by root, outside the connector's 0700 state folder,
    which a runner can't traverse), owned by the slot's runner, 0700.
  - The helper writes the `file` secret there from the descriptor the
    connector passed: the connector can't chown to the runner, or write
    into the runner's 0700 folder.
  - On Windows the service makes them under its state folder, with the
    access lists of §2 (0.1.6): the run's logon SID, never the
    runner's SID, and an inherit-only `OWNER RIGHTS` entry; `secret/`
    grants the logon SID read only, and `work/in/`, with its own
    protected list, read and execute only. Not `systemd-run`: polkit
    sees only the unit
  name and verb, so a rule for it would also let the connector start a
  unit as root, and a unit's environment and command line can be read
  by any local user (`systemctl show`). The helper is the one root
  component; it is small and gets its own review in A3.10. Every other
  descriptor is close-on-exec; tests check that a run inherits only its
  standard streams.
- **Keys at rest (AG3).**
  - Windows: DPAPI of the connector's virtual account. Its master key is
    protected by LSA secrets, so any SYSTEM process can decrypt it. The
    roaming-profile and domain-account notices of §4.2 no longer apply.
  - macOS: the data protection keychain needs a logged-in user, which a
    daemon user never has (question 4). The system keychain may not
    work for a daemon that is not root either (`/var/db/SystemKey` is
    readable by root only); to be checked on a Mac before question 4
    is settled.
  - Linux: a system service cannot prompt. Prefer
    `LoadCredentialEncrypted=` sealed to the TPM2 (systemd-creds) over
    putting the service user in the `tss` group; never a passphrase
    typed at start. (0.1.2, the owner's c, GC #15786) On a machine
    without a TPM 2.0, `install` stops with a clear message unless
    `--no-tpm` is given; then the credential is sealed to systemd's host
    key, which root can read and which is not bound to hardware, and
    `install` and `status` say so. (The lead's call, 2026-11-21) `--no-tpm`
    on a machine that has a TPM 2.0 is refused.
  - The accounts are fixed system users made at install, not systemd's
    `DynamicUser=` (whose uids change, which breaks ACL-based shares).
- **One instance per pairing.** AG1a's "one pairing per MCP client"
  stays: `<n>` names a pairing, and each pairing has its own two
  accounts, service, state and channel. `vettid-agent install --name
  <n> --member <user>` makes one; the stub takes `--name <n>` where it
  takes `--state-dir` today. Names are unique on the computer, and a
  second install with the same name is refused. A second stub on the
  same pairing gets "in use by another agent app", as today.
- **Bound to one member user.** Under UAC the user who ran the
  installer is the administrator, so the member is named explicitly
  (`--member`) and confirmed. Only that user's processes may use the
  channel. (0.1.2: plus an elevated administrator or root, only for
  `pair`, `forget` and `status`; 0.1.11: also the live query and
  `runners`; §4.)
- **The operator's flags.** `--run-path` and `--run-env` are no longer
  the stub's: an agent could set them by editing its own MCP
  configuration. They live in the service's configuration file, which
  only an administrator can change, and the `--run-path` check of
  AGENT-PLAN §4.9 tests whether the **member's** account, the runner
  accounts, or any non-administrator can change the folder. So does the
  "unchangeable program" fallback of AGENT-PLAN 0.1.10 for a program
  with no pin yet. (0.1.2, the owner's a, GC #15787) In this mode the
  fallback's exemption for a pinned program is gone: every program,
  pinned or not, must be in an administrator-only folder, each folder
  up its path checked the same way. `--run-env` values come from that configuration too,
  never from the service's own environment.
- **Uninstall** stops and removes the service, the runner accounts and
  their processes, the logon-right entries (on Windows, 0.1.6, the
  runners' batch right and their console, RDP and network denies, and
  the service's LSA grant of `SeAssignPrimaryTokenPrivilege`, removed
  before the service is deleted), the
  shares' ACL entries and the state directory, after overwriting the
  state file. (0.1.13, Windows, as vettid/vettid-agent#113 built) The
  service's forget zeroes and removes the state first; as a fallback
  for an administrator, uninstall overwrites the
  folder's files only when the forget failed and `--keys-overwrite` was
  given, and otherwise stops before removing anything (AGENT-PLAN
  A5.5). The virtual account's profile stays "in use" for over a
  minute after the service is deleted, so the uninstaller retries its
  removal later or says it is left (0.1.13: on windows-2025 CI it was
  still held after more than 10 minutes; uninstall names it as left
  after 2 minutes, AGENT-PLAN A5.5). What is left behind is checked on
  Windows here and listed in the README.
- **Program files** go in an administrator-only place: `Program Files`
  on Windows (the service's `ImagePath` quoted), `/usr/local/libexec`
  (root-owned) on Linux, `/Library` on macOS. The installer checks every
  folder up the path, as the `--run-path` rule does.
- **Upgrade** replaces the program files (administrator-only folders)
  and restarts the service (not on Windows; see A5.5); the state stays. (0.1.14, Windows, as built,
  vettid/vettid-agent#114) The upgrade starts the new program once to
  confirm it runs, then stops the service again; the order, the hold on
  runs while it works and the outcomes are in AGENT-PLAN A5.5. The stub and the service
  exchange their versions on connect; a mismatch is refused with a
  plain text (NEW, §8) rather than half working.
- **Logs** go to the system log (Windows Event Log, `os_log`, the
  journal) under the pairing's name. Other users of the computer can
  read those logs, so they hold only the pairing's name, the tool,
  the outcome code and a resolved program path, never arguments,
  `cwd`, variable names or values. They are readable by the member, never with
  a value, code, SAS or email address in them (AGENT-PLAN §4.7).
  (0.1.19) One event adds to that list: when a run is ended because
  the member was found to hold Administrators (§5; on Linux
  `member_is_admin`, AGENT-LINUX-RUNTIME §11), its line may also carry
  the run's request id, the run's slot, and the number of processes in
  the run (its job on Windows, its cgroup on Linux) when the end began.
  Whether the end was confirmed is said by the line's fixed text or its
  outcome code, never by another field. They let a hand run tie a
  run's end to the refusal (owner, 2026-12-20). The request id is a
  ULID the connector makes for the member's request: the time that
  request was made, which tells a reader how long it waited and ran,
  and random bits. It is written only when it has that form. It can be
  matched to the requester's own copy of the request, but reading the
  log grants no access to the run or its result: a kept answer is
  read only by a caller whose token user SID is the same (§5), and the
  phone's approval and the run's History entry use other ids. No other
  event carries these fields.
  `vettid-agent status` shows the latest refusal reasons, so the member
  never needs to read the service's state.
- **Crash restart** by the service manager (Windows recovery actions,
  systemd `Restart=on-failure`, launchd `KeepAlive`), at most a few
  times a minute.
- **Unsigned builds.** Windows Authenticode waits for the business
  entity (AGENT-PLAN 0.1.6). Smart App Control or SmartScreen may block
  an unsigned service; tested on Windows here before A5.

## 4. The local channel

AG1a rejected a socket because "every process of the operator's user
can reach the socket". That stays true, and is accepted: those
processes include the agent, which may use the tools anyway. What the
channel must stop is any other user reaching the tools, and anyone
standing in for either end. (0.1.2, the lead's call of 2026-11-21) An
elevated administrator, or root, is also admitted, only for `pair`,
`forget`, `status`, (0.1.11) the live query and `runners` (and
`share`, when it comes), never for tools: on Windows by the client's
token (the Administrators group enabled, high integrity or above,
System included), on Linux and macOS by peer uid 0. The service refuses
`pair` and `forget` from the member's normal process (`status` needs no
elevation, §5). (0.1.11) On Windows `pair` and `forget` are narrowed
further, as AGENT-PLAN A5.5 says: refused when User Account Control is
not in force and when the member is the built-in Administrator; and
`pair` (not an elevated `forget`) is refused to a member that holds
Administrators (GC #27295). Every failed check refuses the connection,
and the service never takes another name.

- **Windows**: a named pipe `\\.\pipe\vettid-agent-<n>-<random>`.
  - The service creates it with `FILE_FLAG_FIRST_PIPE_INSTANCE`. If the
    name is taken (another user created it first, at boot or during a
    restart), the service does not start: it logs it and `status` says
    so (NEW text, §8). That is a denial of service by a local user, not
    a disclosure.
  - Its DACL gives the member's SID read and write of data and
    `READ_CONTROL` (for the owner check below) only, never
    `FILE_CREATE_PIPE_INSTANCE` (the same bit as `FILE_APPEND_DATA`, so
    not `GENERIC_WRITE`). Only the service SID may create instances.
  - The service identifies each client from its token at
    identification level and compares it with the recorded member SID.
    A client at anonymous level, and an AppContainer token, are
    refused. The client's process id (`GetNamedPipeClientProcessId`) is
    never used for identity.
  - The pipe is made with `PIPE_REJECT_REMOTE_CLIENTS`, and its DACL
    denies NETWORK. Its name has a random suffix, kept in a
    configuration file only administrators can change, readable by the
    member (the stub needs it). With on-demand start (question 5), the
    name can be taken while the service is stopped. The stub's owner-SID
    check still refuses a server that isn't the service, so the cost is
    a denial of service, not a disclosure.
  - The stub, `pair`, `status` and `forget` open the pipe with
    `SECURITY_SQOS_PRESENT | SECURITY_IDENTIFICATION`, so a server that
    is not the service cannot act as the member. They check the server
    by the pipe object's owner SID, read through the open handle
    (`GetSecurityInfo`), which must be the service SID. This is not
    by process id, which can be reused.
- **macOS and Linux**: a Unix socket made by the service manager, not
  by the service (which could not create it in a root-owned folder):
  systemd socket activation (`ListenStream=/run/vettid-agent/<n>.sock`,
  `SocketUser=` the connector's account, `SocketGroup=` a group holding
  only the member, `SocketMode=0660`), and launchd's `Sockets` with the
  same owner and mode. On macOS the socket's parent is a persistent
  root-owned folder, `/Library/Application Support/VettID/agent/run/`
  (0755): launchd's `Sockets` doesn't create parents, and `/var/run` is
  cleared at boot (AGENT-PLAN A5.4). The gate is the peer check, not the mode: the
  service compares the peer's uid (`SO_PEERCRED`, `getpeereid`, never
  the pid) with the recorded uid. The stub `lstat`s the socket (a
  symbolic link is refused) and checks that its owner is the
  connector's account and its parent folder is root-owned. The
  server's uid it reads (`SO_PEERCRED`, `getpeereid`) may be root, since
  with socket activation the uid that called `listen()` is systemd's or
  launchd's, so it accepts root or the connector's account.
- **What crosses it**: MCP messages, framed as on stdio, and (question
  9) the contents of files handed in and out of a run, as length-framed
  messages of their own (§6). No file descriptors and no handles are
  passed. The service never opens a path the stub names except as a
  tool's argument (`cwd`, §6).

## 5. Pairing, sessions and the service's life

- **`pair`, `forget` and `share` need an administrator** (question 7).
  The agent can shadow `vettid-agent` in the member's account (its
  `PATH`, an alias, a shell rc file, an npm or brew copy) with a program
  of its own. Its own connector would then show its own SAS, the member
  would approve it, and that connector could ask for `item.run` itself.
  So these three run elevated, from the administrator-only absolute
  path, with `sudo` by its absolute path too, since an rc file can alias
  it: on Linux `/usr/bin/sudo /usr/local/libexec/vettid-agent/vettid-agent
  pair`; on macOS `/usr/bin/sudo "/Library/Application
  Support/VettID/agent/vettid-agent.app/Contents/MacOS/vettid-agent" pair`
  (quoted: the path has a space; AGENT-PLAN A5.4); on Windows the Start
  menu's elevated shortcut. The README gives these lines as written, and
  says to start them only that way. Said plainly: a member with password-less
  `sudo` (NOPASSWD), or UAC set to "never notify", gets no protection
  from this elevation, since the agent can elevate the same way. On
  Linux such a member is refused (`member_is_admin`, AGENT-LINUX-RUNTIME
  §11); on Windows an administrator member is refused whatever UAC's
  setting (AGENT-PLAN §11, "Administrator member"). `status` needs no elevation. The SAS and the
  texts of AGENT-PLAN §11 are shown by the command, as today. The
  pairing code is passed once over the channel and never stored or
  logged (AGENT-PLAN §4.7).
- **When the service runs** (question 5). Proposed: on demand. Socket
  activation (or, on Windows, a service the stub starts) starts it when
  a stub connects, and it stops a while after the last one leaves. So,
  as AG1a has it today, the connector reaches the vault only while a
  client runs it, and catches up on start (AGENT-PLAN §4.6). The
  alternative is always running, which changes both. (0.1.18: and,
  after the last stub leaves, while a run keeps something: the vault
  link below.)
- **Locking the computer** does not end a stub (the agent app keeps
  running). Nothing changes: runs and proxies go on, and the vault's
  own lock and hold rules (AGENT-PLAN §4.4) still apply.
- **When the stub leaves** (the client closes or the member logs off;
  0.1.18: locking alone doesn't end it, as above): runs started for
  that stub go on to their own time limit, and their redacted answers
  are kept for AG9's 10 minutes (0.1.18: in vettid-agent#144's Windows
  build, referred runs only; a run within its tool call ends with the
  call until part 4b-3, below).
  Proxies close, since only the agent that opened them uses them.
  (0.1.18: as built in vettid/vettid-agent#144, Windows.) The service
  keeps **one vault link per pairing**, the vault connection with its
  request client and runs, and it outlives the stub while a run keeps
  something: a run waiting for the vault, starting, running, or
  answered, its answer kept for AG9's 10 minutes. The next stub of that
  member is served on the same link. The link closes, and everything it
  kept is zeroed, when:
  - nothing is kept and no stub is attached (the last kept answer
    expiring closes it only then: an attached stub, or another kept
    run, keeps it);
  - its vault connection stops for good, as when the device is
    unlinked or the relay refuses the agent (a passing network break
    does not close it; a later `check_status` then answers `expired`);
  - a `pair` or `forget` takes its place (the host has not refused it
    `in_use`), before its request is read and whatever its outcome:
    kept runs are lost even if the `pair` is refused as already paired
    or the `forget` fails, and no stub can attach in between. The next
    stub is served by what is then on disk: `not_paired` whenever no
    finished pairing is left (a successful `forget`, a `forget` that
    removed the files but may leave a key, a `pair --restart` that
    replaced the old state and did not finish); otherwise a new link,
    for the new pairing after a successful `pair --restart`; and
  - the service stops.
  Except at the service's stop, which ends every run (AGENT-PLAN §4.9),
  a referred run already started when its link closes is not ended
  (a run within a tool call ends with the call, below): it goes on
  to its own time limit, and its answer is zeroed and given to no one.
  Closing the link also ends an attached stub's session.
  A kept run's answer is read only by a caller whose token user SID
  equals, exactly, the SID of the caller whose call asked for the run.
  Any other caller gets exactly the answer for an id the service does not
  know. The request client's other results, such as an `item.get` the
  member approves after the stub left, also outlive the stub, but only
  while something else keeps the link (they don't keep it themselves).
  They are not bound to a caller, and the next stub of that member can
  read them. That is safe, because the channel admits only the member
  to the MCP tools (`Admit(OpMCP)`), never another account.
  **Open for part 4b-3 (the lead's call, GC #30567).** In this build a
  run the vault answers within the tool call still ends with the call: a
  client that disconnects cancels it. Part 4b-3 keeps such a run like a
  referred run, so that the text above holds for it too. In 4b-3 a member
  found to hold Administrators while a link is kept also closes the
  link. Until then the release guard `runsStartAfterApproval` stays
  false, so no release carries the service's runs (the release workflow
  and `sign-release` refuse such a tag). A build from main does start a
  referred run approved after its call ended, on the link.
- **Sleep and resume, and a wrong clock.** After a resume, or a jump in
  the system clock, the service treats its access session as unknown
  until a `vault.status` answers. It never shows or uses it as live on
  its own clock alone (AGENT-PLAN §4.4, VAULT-MESSAGING §6.8). Runs and
  proxies wait for that answer.
- **Runs outlive a crash on macOS.** Windows job objects and systemd
  units end a run's processes with the service (on Windows, 0.1.6,
  the launcher included: it is in its kill-on-close job from
  creation; its durable record still lets the restarted service end
  a recorded launcher, or else keeps the slot out of use until the
  elevated sweep, §2). On macOS a run started
  in its own session survives a crash of the daemon, so each run is its
  own launchd job, which the service removes, and on restart the
  service ends any run job it finds.

## 6. Runs: what the runner account can reach

A run's program runs as the runner account. That keeps the connector's
secrets from it and from the agent, but it also means **the program
cannot read the member's files**. This is the main cost.

- **The default directory** is the run's `work/`, as today: on Linux
  and macOS owned by the runner for that run; on Windows made by the
  service with §2's access list (the run's logon SID; 0.1.6).
- **A member's folder** as `cwd` (question 1). Proposed: the item's run
  binding gains `folders` (absolute paths, at most 16), set on the
  phone, and `vettid-agent share <folder>`, run as an administrator
  (§5), grants the runner accounts access to a listed folder. A share
  run from the member's account would let the agent share the whole
  home folder, `~/.ssh` included. Shares are ACL entries for the
  runners' own uids or SIDs, never `o+x` or a world-readable mode
  (note that 0755 home folders on older Ubuntu already expose
  world-readable files). A share can be read-only, which is offered
  first. Files a runner writes in a shared folder get an inheritable
  entry giving the member full control. `status` lists the shares,
  and uninstall removes them. A `cwd` outside
  the shared folders is `cwd_not_allowed` (NEW code), plainly. The
  vault checks `cwd` against `folders` as it checks `program` against
  `programs`. This needs a VAULT-MESSAGING change.
- **What this does not fix, said plainly.**
  - A program reads what the agent can write. In a shared folder the
    agent can change the inputs.
  - Git refuses a repository owned by another user unless it is marked
    `safe.directory`. So `git push` in the member's repository fails
    under the runner account unless it is marked. Marking it turns
    `.git/config` back on as a way to run commands (`core.sshCommand`,
    `core.fsmonitor`, hooks), with the secret.
  - Other tools have no such check: npm scripts, `make`, cargo's
    `build.rs`, Python's import path, and on Windows a DLL in `cwd` all
    run what the folder holds.
  - On macOS, privacy controls (TCC) keep a daemon user out of
    Documents and Desktop even with permissions granted. On Linux,
    sharing a folder in a home directory makes the home traversable.
  - A shared folder on a redirected network path is reached as the
    computer's account on Windows. Such folders are refused.

  - Arguments steer too: `git -c core.sshCommand=…` runs a command
    given in `argv`. The phone shows every argument, and a bound
    program with `each: false` runs what the agent passes.
  - The pin still matters: a shared folder may be one the agent can
    write, so a program in it is caught when it changes.

  So a shared folder the agent can write remains a way to steer a run,
  as is any argument. A run is still for a member who reads the command
  (AGENT-PLAN §4.9, "The limit").
- **Narrowing the steering through shared folders** (question 8). The
  agent runs as the member, so anything the member can write, the agent
  can write too. No account boundary separates them. What can be done
  is to make the program not act on what the agent wrote, or to make a
  change to it visible on the phone:
  > (0.1.21, owner's answer a of 2026-12-25, GC #34208) **Replaced.** The
  > profiles and pinned control files below are not built. A prototype
  > on git 2.56.0.windows.4 showed that git reads too much of a
  > repository to be held to a list: a nested repository's settings, a
  > broken `.git/HEAD`, a late `commondir` and a push refspec in the
  > settings each steered a run with the approved settings unchanged.
  > What is built instead is narrower: a git **transfer**, fetch or push
  > only, run in a repository of the connector's own that never reads
  > the member's folder, its objects passed in and out as a bundle
  > (VAULT-MESSAGING §10.11 "Git transfers", AGENT-PLAN §4.9). Every
  > other run of git now asks each time, even with `each: false` (its
  > options alone can start any command); curl, ssh and every other
  > program in a member folder ask each time, as before. The text below is kept for the
  > record of the decision.
  - **Hardened profiles for common programs.** For a program the
    connector knows, a profile fixes how it may be run in a shared
    folder. The profile limits what the agent may ask for, overrides what
    the folder says, and pins the rest. For git:
    - **An allowlist of subcommands and options.** The agent's own
      options can beat the profile's: a later `-c`, `--config-env`, `-C`,
      `--git-dir`, `--work-tree` or `--exec-path`. So can options that
      name a program: `push --receive-pack`, `fetch --upload-pack`,
      `clone -u`, `rebase --exec`, `difftool -x`, `bisect run`,
      `--recurse-submodules`. A run in a shared folder may use only the
      profile's subcommands (to start: `status`, `fetch`, `pull`, `push`,
      `commit`, `add`, `log`, `diff`, `checkout`, `switch`, `branch`,
      `tag`, `merge`, `rebase` without `--exec`), each with its
      allowlisted options. Anything else is `program_not_allowed`, or is
      referred, as the binding says.
    - **Overrides on the command line**, placed by the connector before
      the agent's arguments: neutral values for every fixed-name
      setting that runs a command or redirects traffic (`core.sshCommand`,
      `core.fsmonitor`, `core.hooksPath` set to an empty runner-owned
      folder, `core.pager`, `core.editor`, `core.askPass`, `diff.external`,
      `gpg.program`, `http.proxy`, `http.sslVerify` true, and others on
      the profile's list).
    - **Its own credential helper.** Emptying `credential.helper` would
      also remove the way the secret reaches git. So the profile first
      resets the list (`-c credential.helper=`, which clears every
      helper configured before it), then adds its own, which hands git
      the run's secret (from the `file` secret) for the bound host
      only.
    - `GIT_CONFIG_NOSYSTEM=1` and `GIT_CONFIG_GLOBAL` set to the null
      device (`/dev/null`; `NUL` on Windows), by the connector itself,
      not by the request (whose `GIT_` names stay refused). And
      `safe.directory` for that one folder, on the command line, for
      that one run.
    - **What `-c` can't neutralize:** settings with names the agent
      chooses: `filter.<x>.*`, `diff.<x>.textconv` and `.command`,
      `merge.<x>.driver`, `hook.<x>.command`, `url.<x>.insteadOf` and
      `.pushInsteadOf` (which would send the push, and the token, to the
      agent), `remote.<x>.url` with `ext::`, `http.<x>.extraHeader`. Only
      the pin below catches these, which is why profiles without pins
      (question 8 b) are unsafe.

    ssh's profile: `-F none`, the options given, a `UserKnownHostsFile`
    managed by the connector, and `StrictHostKeyChecking=yes`. curl's:
    `-q` (no `.curlrc`), with `-K` and `-d @file` refused, since they
    read the agent's files as instructions. A program with a profile is
    marked "hardened" in the binding and on the phone. Each profile's
    lists are reviewed, and a new version of the program is checked
    against them before its profile covers it.
  - **Pinning the folder's control files.** The vault records the
    SHA-256 of every file that steers a known program, as it pins the
    program (VAULT-MESSAGING 0.85.3). A change sends the next run to the
    phone, saying which file changed. For git that means:
    - the resolved git folder's `config`, as a normalized projection:
      every setting except exactly these, which change in everyday use:
      `branch.<x>.remote`, `branch.<x>.merge`, `branch.<x>.rebase` and
      `branch.<x>.description`. Otherwise every `push -u` or
      `checkout -b` would ask. (`branch.<x>.pushRemote` stays pinned,
      since it chooses where a push goes);
    - the common folder's `config` and `config.worktree` for a worktree;
    - every file pulled in by `include` or `includeIf`, resolved, or
      else includes are refused;
    - `.gitmodules` and `.git/modules/**/config`, or else submodule
      recursion is refused;
    - `.gitattributes`, `.git/info/attributes`, `.lfsconfig` (or else
      LFS is refused), and the hooks folder.

    Pins catch what a profile misses, at the cost of one more approval
    after the member's own changes to these files.
  - **Programs that run the folder's code by design** (npm scripts,
    `make`, cargo's `build.rs`, a test runner) can't be hardened: running
    the repository's code is what they do. In a shared folder they are
    always referred, every run, and the phone says the program runs code
    from a folder the agent can change.
  - **Profiles in general.** A profile is data shipped with the
    connector (in its administrator-only program folder, versioned with
    each release). It lists a program's override flags and settings,
    and the control files to pin. It is not a git special case: git,
    ssh and curl come first, then the cloud and file tools agents use
    most (`aws`, `gcloud`, `az`, `rclone`). Their own configuration
    already comes from the runner's empty profile, never the member's.
    Each profile also has two more lists:
    - **Refused configuration steering:** the variables and flags that
      point the program at other configuration, refused in the request
      and in `argv`. Examples: `AWS_CONFIG_FILE` and
      `AWS_SHARED_CREDENTIALS_FILE` (an AWS profile's `credential_process`
      runs a command), `CLOUDSDK_CONFIG`, `AZURE_CONFIG_DIR`,
      `RCLONE_CONFIG`, and `--config`/`--profile` flags that name a file.
    - **An endpoint allowlist:** options that send the credential
      elsewhere (`--endpoint-url`, `az rest --url`, gcloud's
      `api_endpoint_overrides`, rclone's endpoint settings) are refused
      unless the value is on the binding's list of hosts. They're handled
      as git's `insteadOf` is.

    A program without a profile runs in `work/` as usual. In a shared
    folder, it is referred every run.
  - **Handing files in and out** (for agents that work on documents
    rather than code; question 9). A run then reads the member's
    documents without any shared folder, so the steering above doesn't
    arise: what the run reads is a copy made before it started. This
    needs a VAULT-MESSAGING change for `item.run`: the file names and
    sizes in the request and the approval.
    - **Who moves the files: the stub.** It runs as the member, the only
      account that can read and write the member's folders; the service
      and the runners can't. It reads the inputs and sends their
      contents over the channel (§4). After the run it receives the
      outputs and writes them. Nothing is shared by ACL.
    - **Inputs** add no new exposure: the agent can already read every
      file it names. The service writes them read-only into the run's
      `work/in/`. Caps: at most 16 files, 16 MiB each, 64 MiB in all.
    - **Outputs**: the service reads `work/out/` after the run ends.
      - (0.1.6, Windows) It opens `work/out/` itself with
        `FILE_FLAG_OPEN_REPARSE_POINT`: a run could turn it into a
        junction before the outputs are read. If it is a reparse
        point, no output is read, and the run's answer says so with
        texts already approved: each named output is reported not
        copied with the reason `link` (AGENT-PLAN §4.9 "The result"),
        and the answer gives §11's "Some files were not copied back:
        <names> (… not a plain file …)"; no new text. Otherwise it
        keeps that handle and opens every output entry relative to it
        (`NtCreateFile` with `RootDirectory` set to that handle),
        so the reparse check and the reads hit the same folder.
        (0.1.11) Measured by vettid/vettid-agent#103 in CI: a runner can
        make `work\out` a mount point with `FILE_WRITE_DATA` on it
        alone, and every named output is then reported `link`.
      - It accepts only regular files owned by the slot's runner, with a
        link count of 1, opened with `O_NOFOLLOW`, never a reparse point
        or a symbolic link. A run can't link an output to the
        connector's state, and macOS has no `protected_hardlinks`.
      - Flat names only: no folders, no `..`, no absolute paths, no
        stream names (`:`), and no reserved Windows names: (0.1.5) the
        list of VAULT-MESSAGING §10.11's flat-name rule (`CON`, `PRN`,
        `AUX`, `NUL`, `COM0`–`COM9`, `LPT0`–`LPT9`, the superscript
        forms, `CONIN$` and `CONOUT$`, any case, judged up to the first
        dot with trailing spaces dropped).
      - Caps: at most 16 files, 16 MiB each, 64 MiB in all; past them, the
        rest is dropped, and the answer says so.
    - **Writing them**: the stub writes into the request's output
      folder, the string the vault checked against the binding, as
      AGENT-PLAN A3.8b says (opened by handle; a link, or a final path
      other than that string, is refused). It creates each file new
      (`O_CREAT|O_EXCL`, `CREATE_NEW`) and never overwrites; a name taken
      gets a numbered suffix. It never follows a link in the destination.
    - **Redaction**: output files would bypass the redaction of standard
      output, so a steered run could write the secret into `out/`. Each
      output file is redacted the same way (AGENT-PLAN §4.9), over its
      bytes, before it leaves the service. A binary file in which the
      value happens to appear is changed by that, and the answer says
      which files were redacted. The limit stays as for standard output:
      an encoding the redaction doesn't know gets through.
  - **Not covered, said plainly:** file contents a program reads as data
    (a file the agent wrote that git then pushes, for example) still
    go where the command sends them. And a program with no profile, run
    in a shared folder, is only as safe as what it reads there.
- **What a runner cannot use, said plainly.** The member's own tool
  installs (nvm, pyenv, cargo or rustup in the home folder), the
  member's SSH agent, Git Credential Manager and `known_hosts`. A run
  that needs them fails. The README says which programs work, and
  how to install them for all users.
- **The pin** (VAULT-MESSAGING 0.85.0) still applies, and is stronger
  here. A program in an administrator-only folder, run under an account
  the agent cannot touch, can no longer be attached to or read.
  (0.1.2, the owner's a, GC #15787) In this mode the pin no longer
  stands in for the folder check: a program, pinned or not, runs only
  from an administrator-only folder.

## 7. Proxies

The proxy's listener stays on 127.0.0.1 in the connector service, with
its token (AGENT-PLAN §4.9). Any local process that has the token can
use it, as today. The value itself stays in the service's memory, which
neither the agent nor a run can read. A proxy closes when the stub that
opened it leaves (§5).

## 8. No silent fallback, and the texts

- `leash.run_with_secret` and `leash.open_proxy` work only in a service
  whose accounts are not the member's. A stub started with `--name`
  never falls back to running the connector in its own process.
  Without the service, those tools answer `separate_account_required`
  (NEW code) with the NEW text "Running programs and opening proxies
  with a secret need the connector installed in its own account. Run
  `vettid-agent install` as an administrator, then try again."
- A service whose connector or runner account turns out to be the
  member's, or an administrator's, refuses runs and proxies and says
  why in `status`.
- The connector as built today (one process, the member's account)
  stays available for `use`, the catalog and reveal (question 2). Its
  `status` says "Runs and proxies are off: the connector runs in this
  agent's account." (NEW)
- Other NEW texts:
  - "The connector service is not running. Start it, or run `vettid-agent install` again." (no channel);
  - "The connector service and this program are different versions. Run `vettid-agent install` again." (version mismatch);
  - "Another program took the connector's channel name, so the service did not start. Restart the computer; if it happens again, tell your administrator." (name taken);
  - "That folder is not shared with the connector for this item. Share it on your phone and with `vettid-agent share`." (`cwd_not_allowed`).

## 9. Owner decisions (2026-11-05)

The owner answered "rec" to questions 1–8 (thread
01M6PJBQ3EDEM96YVN5VETNT17) and "both" to questions 8 and 9 (thread
01M6PJBE4MSPWMVSKD6CD8VX8M):

- **1 a:** member folders per item, through an administrator-only
  `share`, read-only offered first;
- **2 a:** the same-account connector kept for `use`, the catalog and
  reveal only;
- **3 a:** three accounts (the connector and two runners) and a service
  per pairing;
- **4 c:** macOS runs and proxies wait for signed builds;
- **5 b:** the service starts on demand;
- **6 a:** two runner slots, a slot reused only once every process of
  the previous run is confirmed gone (on Windows, 0.1.6: the run's
  job terminated, confirmed empty, then closed, together with the per-run logon lock
  the owner chose on 2026-12-01, Ground Control #21814 b, so that a
  process which left a job cannot reach a later run; the residual
  the owner accepted, Ground Control #21985 a, #22106 a and #22151 a,
  is narrowed by the launch path of #22326 a and #22341 a
  (`LogonUser` and `CreateProcessAsUser` by the service, every list
  given at creation), on which the earlier windows were measured
  closed, #22418; the launcher is confirmed gone before the program's
  resume, #22558; what such a process can still reach is the
  member's shared folders, what a run locks with its own explicit
  list under wbl (Python's private folders, explicit-list files and
  the runner-owned key file while it exists, which after a service
  crash is until the restarted service deletes it; the owner's choice
  #23526), the runner's hive while another logon has it loaded (a
  run is refused while it is), until #77 round 5b item 22 the
  program's query-limited open, and, with a leaked password, a batch
  logon (console, RDP, network and `runas` sign-in refused, #22440
  a); the launcher is in its kill-on-close job from creation, and a
  launcher left by a service crash is ended by the restarted service
  from its record, or else the slot stays out of use until the
  elevated sweep; §2);
- **7 a:** `pair`, `forget` and `share` need an administrator;
- **8 a:** hardened profiles plus pinned control files, as a general
  mechanism for non-coding agents too; (0.1.21) narrowed by the owner's
  answer a of 2026-12-25 (GC #34208) to git transfers, fetch and push
  only (§6, the note under "Narrowing the steering");
- **9 a:** handing files in and out, with the hardened copy-back of §6.

The questions as they were asked follow, for the record.


1. **Member folders for runs (§6).**
   - a (recommended): `folders` in the item's run binding, set on the phone, with a VAULT-MESSAGING change, shared by an administrator-only `share` with per-runner ACL entries, read-only offered first. Git works there only once a folder is marked `safe.directory`, which re-opens `.git/config`.
   - b: runs only in `work/`, no member folders. This is the simplest, but `git push` in the member's repository then does not work.
   - c: folders shared at install, not per item. No spec change, but coarser.
2. **The same-account connector (§8).**
   - a (recommended): keep it for `use`, the catalog and reveal, with §2's statement that the vault cannot enforce the mode.
   - b: drop it, the service only.
3. **One instance per pairing (§3).**
   - a (recommended): three accounts (the connector and two runners) and a service per pairing, as AG1a's one pairing per client.
   - b: one service and runner per member user, holding several pairings. Fewer accounts, but the pairings share them.
4. **macOS keys (§3).** Neither choice is free.
   - a: the system keychain, with an access list naming the connector
     by its code-signing requirement. AG3 (§4.2) rejected the
     file-based keychain because its items travel with Migration
     Assistant, and the access list needs signed builds (A5.2).
   - b: the passphrase protector, typed by an administrator at each
     start. Then the service cannot restart unattended after a crash
     or a reboot.
   - c (recommended): macOS runs and proxies wait until signed builds
     exist, and then a. Until then macOS gets the same-account connector
     (§8) only.
5. **When the service runs (§5).**
   - a: always, as a service, catching up continuously.
   - b (recommended): on demand, started by socket activation (Windows:
     a service the stub starts), stopped a while after the last stub
     leaves. Closest to AG1a's "reaches the vault only while a client
     runs it".
6. **Runner accounts (§2).**
   - a (recommended): two per pairing, one per run slot, with fresh
     per-run folders in place of a profile, and a slot used again only
     once every process of the previous run is gone.
   - b: one per run, made at its start and removed at its end
     (Linux `DynamicUser=`-like; slower, and on Windows a profile is
     made for every run).
   - c: one per pairing, with one run at a time instead of two.

   With a, a slot is used again only after every process of the
   previous run is gone (§2).
7. **Elevation for `pair`, `forget` and `share` (§5).**
   - a (recommended): yes, from the administrator-only path, since the
     agent can shadow the command in the member's account.
   - b: no, run from the member's account (the agent can then pair a
     connector of its own and share any folder).
8. **Steering through shared folders (§6).** *Decided: a (above).*
   - a (recommended): hardened profiles for git, ssh and curl
     (allowlisted subcommands and options, overrides, their own
     credential helper), plus pinned control files for git. Programs
     that run the folder's code are always referred in a shared folder,
     and so is any program without a profile.
   - b: profiles only, no pinned control files. This is **unsafe**:
     settings with names the agent chooses (`url.<x>.insteadOf`,
     `filter.<x>.*` and others) can't be overridden, and only the pin
     catches them.
   - c: no shared folders at all (question 1 b). Runs use `work/` only,
     and the steering doesn't arise.
9. **Handing files in and out (§6).** *Decided: a (above).*
   - a (recommended): yes. Input files are copied read-only into
     `work/`, outputs go back to a folder the member chose. Document and
     data agents then need no shared folder. This needs a VAULT-MESSAGING
     change.
   - b: not now. Such agents use shared folders, under question 8.

## 10. What changes elsewhere, once approved

- **AGENT-PLAN.**
  - A new decision, AG14 (AG10 stays withdrawn, as 0.1.5 said). AG1a gains the exception: the stub, the service and their channel, and (question 5) the vault reached while no client runs.
  - §4.2 and AG3: the keys under the connector's account, per platform.
  - §4.6: catching up.
  - §4.7: "never listens" gains the channel.
  - §4.9:
    - runs under the runner account, and only in this mode;
    - the `--run-path` check against the member's and runner's accounts;
    - where the environment's `HOME`, `USERPROFILE` and `APPDATA` come from (fresh per-run folders, the profile never loaded);
    - "when the connector exits, it kills its runs" read per §5.
  - New PRs before A3.8a ships:
    - the service, runner and stub (A3.10);
    - the installer and uninstaller per platform (moved forward from A5);
    - the channel tests.

    This changes "What blocks what" and AG4's platform order. The dev-stack tests run the service under test accounts.
- **VAULT-MESSAGING.** `folders` and `cwd_not_allowed`, if question 1 is a.
  (0.1.6) A field of `item_ways.run` that marks a `file` secret as an
  ssh key, so the binding, never the agent's request, decides that it
  takes the runner-owned key file on Windows (§2), and how the
  connector learns it: from the vault, with the approved run (for
  example in the answer to `item.run`), never from the agent's
  request; owed to the owner, none written here.
- **The Android app.** (0.1.6) The member's setting of that field in
  the item's binding (AA7), with its text, owed to the owner.
- **The Android app.** The binding's folders (AA7), if question 1 is a.
- **Tests on Windows (this machine).**
  - An install and uninstall leave nothing behind.
  - The service account's DPAPI.
  - The pipe refuses another user, an anonymous client and a squatted name.
  - The member's account cannot open a run's process or secret file.
  - A run cannot read the connector's state or open its process.
  - The service holds no impersonation privilege.
  - Sleep, a second Windows user, and Defender or SmartScreen on the service.
  - The full Windows test list is in AGENT-PLAN's A3.10b, A3.10c and A5.5 rows (Tests cells); this list defers to them.
