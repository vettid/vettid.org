---
title: AGENT-SEPARATE-ACCOUNT
status: approved by the owner 2026-11-05 (§9); design note. Nothing here is built; AGENT-PLAN and the code follow
version: 0.1.6
date: 2026-12-02
owner: Al Liebl (Mesmer)
component: vettid-agent (the agent connector): install, process model, keys at rest, runs and proxies
related:
  - AGENT-LINUX-RUNTIME.md (0.1.5, draft) §11 — who counts as an administrator on Linux
  - AGENT-PLAN.md (0.1.26) AG1a, AG3, AG4, AG11, §4.2, §4.6, §4.7, §4.9, A3.8, A3.9, A5
  - VAULT-MESSAGING.md (0.93.2) §10.11 "Ways to use a secret"
changelog:
  - 0.1.6: 2026-12-01/02, erratum from what the CI probe measured on
    windows-2025 (vettid/vettid-agent#77, up to 915199b, each claim
    with its baseline and controls) and the owner's decisions b on
    Ground Control #21814 (a per-run logon lock) and b on #21903 (stop
    measuring existing tasks; fail secure instead), with the lead's
    calls (#21723, #21750, #21888). §2 "A run ends with everything it
    started", on Windows: the connector's service cannot find a
    runner's processes by SID, so **the run's job is the boundary**, and
    **each run's secret and program are bound to that run's own logon
    SID** (decision 6 a's "confirmed gone" is met by the two together,
    but for the residual; §9). Routes outside the job are listed with
    what was measured;
    scheduled-task creation is denied to runners at install, and
    existing task files and folders a runner could change are denied
    too; each run gets its own temporary folder; the SID sweep is in the
    elevated `status` and repair. §3: the program token's default
    access list grants the run's logon SID (set before the program
    starts; a lock added after start is not relied on, measured); a
    leaked runner password no longer "keeps the slot out of use" (the
    service cannot see those processes; the logon lock covers it, but
    for the residual below); the
    station entries are edited per runner under one lock. **After the
    owner's a on #21985, #22106 and #22151 (2026-12-02, "still accept;
    narrow both windows and measure them in #77"):** §2 and §3 state
    every window the logon lock does not cover: a process of that
    runner already outside a job can open the launcher from its
    creation until the service's lock (measured at 915199b: 0.0–0.6 ms
    from `CreateProcessWithLogonW`'s return, 0.9–1.3 ms from the
    kernel's creation; the earlier "about 100 ms" was the probe's own
    polling interval) and every thread the launcher makes between the
    resume and its thread lock, the loader's and the Go runtime's
    (sysmon and others; about 25 ms, inferred; to be attacked in #77,
    which counts the threads by creator and measures the window with
    and without `MaxLoaderThreads=1`, which narrows only the
    loader's), and keep that handle; the launcher's token gets no new
    open after the service's lock (measured) but is reachable through
    a handle taken in either window, for as long as the handle is
    held, and so is the secret, by every way (`file` and `stdin`
    through the launcher's handles to the program and its standard
    input; `env` also in the launcher's memory while it holds it).
    Each way out is listed
    with what closes it (or that nothing does), a service crash
    between the create's return and the job assignment among them
    (only the elevated sweep covers it); BITS and COM activation are
    "refused where tried"; the per-run desktop, the station entry and
    the report pipe, which grant the runner's SID, are named as
    reachable. Locks, design to be measured in vettid/vettid-agent#77
    before anything is built: the service locks the suspended
    launcher's process and first thread before resuming it, the
    process with **no entry for the logon SID** (the program holds the
    same logon SID, and an entry would give it full access to the
    launcher's process, alive or dead; the launcher keeps that list,
    reaches itself through its pseudo-handle and locks only its token;
    the launcher's threads lose the logon SID's entry before it exits:
    it records its threads' ids, switches its default list to one
    without it and, as its last act, sets each recorded thread still
    its own to a list without it and reads it back, threads made
    after the switch carrying the switched list, since 0x1fffff on a
    thread includes `THREAD_DIRECT_IMPERSONATION` and
    `NtImpersonateThread` would give the program the launcher's
    INTERACTIVE-enabled token, inferred; the earlier "an exited thread
    gives no context, process or token" argument is superseded), so
    the program and an earlier logon get no open of the launcher's
    process beyond `SYNCHRONIZE` (the `OWNER RIGHTS` 0x100000; design;
    0.1.3 measured every open tried refused with the launcher's own
    list of that time), and an earlier
    logon gets no open of a launcher thread or the program's first
    thread beyond `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION`
    (`OWNER RIGHTS` 0x100800, information only: an `OpenThreadToken`
    through it meets the impersonation token's own list, and the
    launcher never impersonates); the launcher sets
    its default access list and then locks every thread it already
    has (its own lock left most of its threads open to
    `THREAD_SET_CONTEXT`; after the new lock an earlier logon opened
    0 of 12, measured); the program's process and first
    thread are locked at creation, through `CreateProcessAsUser`'s
    `lpProcessAttributes` and `lpThreadAttributes` (measured before:
    an earlier logon could resume the first thread before the
    service's checks; if lists at creation do not work, the fallback's
    window must be listed), and the launcher sets the program token's
    own list,
    `D:P(A;;0xf01ff;;;SY)(A;;0xf01ff;;;<logon SID>)(A;;0x8;;;OW)(A;;0x8;;;BA)`,
    read back per run from the program's actual primary token and set
    there if it differs (a failure refuses the run as "an access
    list"); `CreateRestrictedToken` comes after the launcher's default
    list, from the handle opened before its lock, and the launcher's
    whole order is in §3 (f). Administrators get `TOKEN_QUERY` in the
    launcher token's list, the program token's own list and both
    default lists, so the elevated sweep can still identify a runner's
    process by SID ("an administrator can open them" is marked as
    measured under the earlier lists). Every lock has a
    limited `OWNER RIGHTS` entry with exact masks, `0x1fffff` for the
    logon SID and SYSTEM; the default lists give those two full
    access as `GENERIC_ALL`, mapped per object type (not 0x1fffff),
    and `OWNER RIGHTS` 0x100000 only (measured 0x101000, which let any
    logon of the runner resume the program's first thread, measured,
    its later threads by the mask, inferred, and open its process
    query-limited), and the launcher's gives the service 0x101001
    (the probe set 0x121001 there); §2 says why and which masks were
    measured. The service creates the run's job before the launcher
    (the measured window also held the job's creation), takes the
    run's logon SID from the launcher's as-created security descriptor
    (exactly one `S-1-5-5-x-y` entry; its read measured), **locks the
    launcher before it grants** the SID on the run folders, `secret/`
    excepted (the job and its UI limits are made before the launcher,
    so the measured 0.0–0.6 ms has only the assignment and the
    descriptor read in it by design), resumes the launcher, compares
    the SID in the launcher's report before the program's resume,
    checks the program's thread, job and image, and, by the secret's
    way: grants `secret/` and its file **last**, just before its
    `ResumeThread` (`file`); writes standard input only after the
    resume (`stdin`); or, for `env`, whose value the launcher must
    hold since the environment is fixed at `CreateProcessAsUser`,
    sends the value over a service-to-launcher pipe only after its
    lock and the SID match, and the launcher wipes its copy after the
    start (said plainly: it is in the launcher's memory until the
    launcher exits); the launcher's `lpCurrentDirectory` is its own
    folder, and its token handle opened before its lock has exactly
    the rights listed in §3 (f); the new failure steps refuse the
    run, each under a step name §11 already has (a failed
    `CreateProcessAsUser`, which carries the program's process and
    first-thread lists, is "the start"; the fallback's failed set of
    those lists is "the lock"; a grant removal that fails on a
    mismatch leaves the folders to the slot's cleanup, and the slot
    out of use if that fails). "Refused every open" of the
    program is narrowed to the opens tried; the 0.1.3 sentence that
    the program can read the launcher's token groups through
    `TOKEN_QUERY` is kept only for the lists of 0.1.3. Every run folder
    the service makes gives the logon SID Modify inherit-only and no
    `DELETE` on itself, so a run cannot move it out of cleanup's reach
    (design). What is owed to the owner is marked: where the member
    learns that `ssh -i` with a `file` secret is not supported on
    Windows, and that a runtime's private folder keeps a slot out of
    use (two ordinary Python runs could take both), with a cleanup
    pass as the runner in a fresh job named as a design option, not
    decided. COM activation from a run is
    measured as refused, against working controls (#77 at 06f4230),
    and the routes say which token each ran under. Every folder the
    service makes for a run (`work/` and `work/out/`, `tmp/`, `HOME`
    or `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`) grants that run's
    logon SID Modify, never the runner's SID, with an inherit-only
    `OWNER RIGHTS` entry of 0x120000 (measured with the service-read
    SID at 915199b); Modify is design, with git and node measured
    working and Python's `tempfile.mkdtemp` failing; `work/in/` has
    its own read-only list, like `secret/`; cleanup never follows a
    reparse point, and removes a run folder that was itself turned
    into one as a reparse point (design, from Windows' semantics, not
    measured); §6: `work/out/` itself is opened as a reparse point,
    and if it has become one no output is read, under texts already
    approved; a folder the service cannot empty, a runtime's
    private folder being the common case, keeps the slot out of use.
    OpenSSH refuses a service-owned key, so the `file` secret's
    ownership for ssh keys is open and `ssh -i` with a `file` secret
    is not supported on Windows until #77 settles it. Sentences that
    said the lock covers "any process" or a leaked password are
    corrected, and the "git, node, npm, ssh and python run" of 0.1.3
    is marked as measured under the lists of that time (under the
    final lists git and node work, Python's `tempfile.mkdtemp` fails
    and `ssh -i` with a service-owned key is refused). AGENT-PLAN
    0.1.26 updates A3.10c's row and §4.9 to match. **Fix round of
    2026-12-02 (the lead's rulings after both reviewers at
    d74e7061c):** the launcher's last thread set is ordered (record
    the thread ids, switch, then open, check the owning process, set
    and read back each recorded thread) and applies to the threads
    that still carry the logon SID, with positive controls and the
    read-back before exit as the assertion; the elevated sweep
    enables `SeDebugPrivilege`, identifies a runner's process by the
    process object's owner SID (the token's user as a second source,
    which serves only processes that have not rewritten their
    token's list) and fails closed, with tests (design, to be
    measured in #77), and the places §2 and §3 lean on it say so; a
    window handle reaches the launcher's token for as long as it is
    held, and reaches a `file` or `stdin` secret too; the service
    resumes the program only on a launcher exit code of 0, read
    through the creation handle (any other code is "the lock"; a test
    kills the launcher after its report); the secret pipe is
    specified exactly (outbound, byte mode, the logon SID's entry and
    the launcher's open, sent only after every lock succeeded and the
    SID matched, closed after its one write, the value only in wiped
    buffers); §6 reads outputs relative to the held `work/out/`
    handle; the secret pipe's failure is "the start" as its creation
    or client check; the `OpenThreadToken` clause covers a token the
    program impersonates; the service's 0x101001 on a token is noted
    beside the 0x8.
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
  residual the owner accepted, every window of it stated (below): the
  run's job, and a lock on the run's own logon.**
  - **The job is the boundary for what the service can see.** Every
    process of the run is in its kill-on-close job, which refuses
    breakaway (measured). At the run's end the service terminates the
    job, confirms it has no active process, then closes it; the slot is
    used again only then. The service cannot find a runner's processes
    by SID: it can list them, but it is refused their tokens (measured
    by vettid/vettid-agent#77).
  - **The per-run logon lock (owner's decision b, Ground Control
    #21814)** is a second barrier against a process that left a job;
    it does not hold against one that is already outside when the
    next run's launcher is created (the residual, below). Each run's
    seclogon logon has its own logon SID (measured: three logons of
    one runner, three SIDs; the program's logon SID equals its
    launcher's, read by an administrator). The run's secret folder
    and file are owned by the service, with a protected access list
    granting SYSTEM, Administrators, the service and **that run's
    logon SID only** (read only); the program's process and first
    thread are created with access lists of their own, and its later
    threads with a default access list, all granting **that logon
    SID**, SYSTEM, the service and a limited `OWNER RIGHTS` entry, set
    by the launcher **before** or **in** `CreateProcessAsUser` (§3
    (c)). Measured: the same logon opens the program and reads the
    secret (the positive control); a process from an earlier or later
    logon of the same runner, and the other runner, are refused the
    secret and **the opens of the program that were tried**: its
    process for the VM, duplicate-handle and query rights, `WRITE_DAC`
    and `WRITE_OWNER`, and its threads for `THREAD_SET_CONTEXT` (0 of
    8; vettid/vettid-agent#77 at eda64bd). **Not refused under the
    measured list, said plainly** (measured at 915199b, with the
    default list's `OWNER RIGHTS` entry at 0x101000): its 0x1000 let
    any logon of the runner open the program's process for
    `PROCESS_QUERY_LIMITED_INFORMATION`, and on a thread 0x1000 is
    `THREAD_RESUME`, so another logon could resume the program's
    threads (measured for the first thread only, #22244 item 9; for
    later threads inferred from the mask). **So the `OWNER RIGHTS`
    entry of both default lists (the launcher's and the program's) is
    0x100000, SYNCHRONIZE only**
    (0.1.6; design, to be measured in #77: it removes `THREAD_RESUME`
    on later threads and the query-limited open of the program), and
    the program's first thread is locked at its creation (§3 (c)), so
    another logon gets no open of it beyond
    `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (`OWNER RIGHTS`
    0x100800; in particular no `THREAD_RESUME`,
    `THREAD_SUSPEND_RESUME`, `THREAD_SET_CONTEXT` or `WRITE_DAC`;
    what it leaves is information only, as a file's `READ_CONTROL`
    is below: an `OpenThreadToken` through it meets the impersonation
    token's own list, and the launcher never impersonates; a token the
    program impersonates carries the program's default list, which
    gives another logon nothing).
    `OpenProcessToken` on the program is refused
    (measured); the program token's own access list could not be read
    (not shown), so the launcher sets it and reads it back per run
    from the program's actual token (§3 (c); design, to be measured
    in #77). A
    lock added after start is **not** relied on: measured, a process
    of another logon could then rewrite the program's access list and
    open most of its threads.
  - **Where the service gets the logon SID, and in what order (design;
    to be measured in vettid/vettid-agent#77, owner's a on #22106 and
    #22151).** The service cannot read the launcher's token (measured:
    its `OpenProcessToken` is refused), so it takes the run's logon
    SID from the **launcher process's as-created security
    descriptor**, which must hold **exactly one** `S-1-5-5-x-y` entry
    (measured at 915199b: the SID the service read there equals the
    one an administrator read from the launcher's token). The order
    (0.1.6, lock before grant): seclogon creates the launcher
    **suspended**, with `lpCurrentDirectory` the launcher's own
    administrator-only folder (never a run folder); the service
    assigns it to the run's job, which the service made, with its UI
    limits, before the launcher (if the assignment fails, the service
    ends the suspended launcher through the handle the create
    returned), reads the SID, **locks the launcher's process and first
    thread** (next bullet), then adds that SID's entries to the run
    folders' access lists (until then they grant SYSTEM,
    Administrators and the service only), applied with propagation to
    anything already in them (the inputs written into `work/in/`
    before the grant get the entry that way; or the service writes
    them after the grant), and only then resumes it. **`secret/` is
    not in this grant:** it and its file get no entry for the logon
    SID until the last step below. The launcher reads its logon SID
    from its own token's groups, through the token handle it opened
    before its own lock (§3 (f)), opens `cwd` and starts the program
    after that, and its report carries the logon SID (§3 (d)). The
    service compares that SID with the descriptor's **before** it
    resumes the program, then checks the program's thread, job and
    image, and only then resumes it. **The secret, by the way it is
    used (0.1.6; design, to be measured in #77):**
    - **`file`:** the service adds the SID's entry to `secret/` and
      its file **as the last step before its `ResumeThread`**; the
      launcher never needs it;
    - **`stdin`:** the service writes the program's standard input
      only **after** the program's resume; the launcher never needs
      it;
    - **`env`:** the program's environment is fixed at
      `CreateProcessAsUser`, so here the launcher does hold the value.
      The service sends it to the launcher over a service-to-launcher
      pipe (written only by the service, read by the launcher; §3
      (d), "the secret pipe") **only after** the service's lock and
      the SID match, and only if the launcher's early report shows
      every lock succeeded (the launcher reports its logon SID before
      it starts the program); the service closes the pipe after its
      one write, before the program's resume; the launcher builds the
      program's environment block, starts the program and wipes its
      copy. **Said plainly:** an `env` secret is
      then in the launcher's memory from that point until the
      launcher exits, so a process holding a handle taken in either
      window below can read it (the same accepted condition: a
      process of that runner already outside a job).

    A descriptor read that fails, not exactly one `S-1-5-5-x-y` entry,
    a lock or a grant that fails, or a mismatch refuses the run with
    AGENT-PLAN §11's "The program could not be started safely
    (<step>)." (the step names of §3's failure handling); on a
    mismatch the service removes the grants it made and closes the
    job (if a grant's removal fails, the slot's cleanup removes the
    folders; the slot stays out of use if that fails). The
    descriptor can be changed by a handle taken in the first window
    below (inferred), so the SID is sound under the same condition as
    the residual.
  - **What the logon lock does not cover (said plainly; the owner
    accepted it, decisions a on Ground Control #21985, #22106 and
    #22151, the last on 2026-12-02: "still accept; narrow both windows
    and measure them in #77").** The launcher is created by Windows'
    seclogon as the runner, and any other process of the same runner
    account can open it with full access until a lock is put on it; a
    handle taken then keeps working after every later lock (measured
    by vettid/vettid-agent#77, with the launcher held suspended). The
    service cannot give the launcher an access list at creation or
    change its token (measured: opening the token for
    `TOKEN_ADJUST_DEFAULT` is refused). The launcher's own lock as
    0.1.3 had it (§3 (b)) covered its process and token, **not its
    threads**: measured, after that lock an earlier logon of the same
    runner still opened 10 of the launcher's 11 threads for
    `THREAD_SET_CONTEXT`, and 5 of 10 (#22026 reported 5 of 11) when
    the launcher had first set its own default access list. Control
    of a thread is control of the launcher, and with it the run's
    secret and program. **So two more locks are required (design;
    owner's a on #22106; the run is refused until #77 measures them),
    and a last step before the launcher exits (0.1.6, the lead's
    ruling; design, to be measured in #77), each list with a limited
    `OWNER RIGHTS` entry:**
    1. the service, before it resumes the suspended launcher, sets the
       access list of the launcher's process to
       `D:P(A;;0x1fffff;;;SY)(A;;0x121001;;;<service>)(A;;0x100000;;;OW)`,
       with **no entry for the logon SID** (0.1.6: the program holds
       the same logon SID, and an entry for it would give the program
       full access to the launcher's process, alive or dead; the
       launcher reaches itself through its pseudo-handle and needs no
       entry), and of its first thread to
       `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x120801;;;<service>)(A;;0x100800;;;OW)`
       (threads keep the logon SID's entry while the launcher works:
       it reopens them to set their lists; step 3 removes it). The
       service's handles from `CreateProcessWithLogonW` carry the
       rights to do this (0x1fffff, measured, #22244 item 2). The
       launcher keeps this process list and sets no process list of
       its own;
    2. the launcher sets its token's default access list to the logon
       SID and SYSTEM (full: `GENERIC_ALL`, mapped per object type,
       not 0x1fffff), the service as the program's list has it
       (0x101001, §3 (c)), Administrators `TOKEN_QUERY` (0x8, so the
       elevated `status` can still identify a runner's process by
       SID; below) and `OWNER RIGHTS` 0x100000, then sets the access
       list of **every thread it already has** to the service's thread
       list above, so no thread made before the change stays open;
       threads it makes later get the default list;
    3. **the launcher's threads lose the logon SID before it exits.**
       The program holds the same logon SID, and 0x1fffff on a thread
       includes `THREAD_DIRECT_IMPERSONATION` (0x200): through
       `NtImpersonateThread` against a launcher thread the program
       would get the launcher's token, INTERACTIVE enabled, with no
       process or token handle at all (a reviewer's finding on
       vettid/vettid.org#698; inferred from Windows' semantics, to be
       measured in #77). So, after its thread locks and before it
       exits, the launcher, in this order: (a) records the ids of the
       threads it has; (b) switches its token's default access list
       to one without the logon SID (SYSTEM `GENERIC_ALL`, the service
       0x101001, Administrators 0x8 and `OWNER RIGHTS` 0x100000), so
       threads made after that have no entry for it; (c) as its last
       act, for each recorded thread id, opens the thread for
       `WRITE_DAC|READ_CONTROL`, confirms with `GetProcessIdOfThread`
       that it is still a thread of its own process (thread ids are
       reused; an id that is not is skipped), sets its list to
       `D:P(A;;0x1fffff;;;SY)(A;;0x120801;;;<service>)(A;;0x100800;;;OW)`
       and reads the list back. **The last set applies to the threads
       that still carry the logon SID**, the recorded ones. A thread
       made after the switch carries the switched default list (no
       logon SID; the launcher, as owner, gets `SYNCHRONIZE` only) and
       is not set; an open refused on a thread not in the recorded
       set is expected, not a failure. A failed set or read-back of a
       recorded thread is a failure (§3, failure handling). (0.1.6 had
       argued this safe because an exited thread gives no context,
       process or token; that argument is superseded, since
       impersonation needs neither.) An A3.10c test checks that after
       the program's resume the program cannot open any launcher
       thread for `THREAD_DIRECT_IMPERSONATION`, and that
       `NtImpersonateThread` against each launcher thread id gives it
       no INTERACTIVE-enabled impersonation; its positive controls: a
       recorded thread after the last set grants the service
       `READ_CONTROL` (in its 0x120801) and reads back as that list,
       and a launcher thread made after the switch gives an earlier
       logon of the runner `SYNCHRONIZE` only. **The assertion that
       must hold is that read-back, made before the launcher exits**,
       through the service's `READ_CONTROL`: a test after the exit can
       pass only because the thread objects are gone.

    **Why the `OWNER RIGHTS` entry:** without one, the runner, as the
    object's owner, keeps `READ_CONTROL|WRITE_DAC` and can rewrite the
    list (measured on the program, Ground Control #21887). **The masks
    were measured with the lists as the probe set them** (#77 at
    915199b), which differ from the lists above in three places: the
    process list also had the logon SID with 0x1fffff (removed in
    0.1.6, above); the launcher's default list gave the service
    0x121001, where 0x101001 is specified, and `OWNER RIGHTS`
    0x101000, where 0x100000 is specified. Under those lists, after
    the launcher's thread lock an earlier logon of the same runner
    opened 0 of 12 launcher threads for `THREAD_SET_CONTEXT` and 0 of
    12 for `WRITE_DAC` (the same logon, the control: 11 of 11 for
    `THREAD_SET_CONTEXT`); after each lock an earlier logon was
    refused `WRITE_DAC|READ_CONTROL` and `WRITE_OWNER` on the
    launcher's process and every thread; and on the launcher
    `PROCESS_QUERY_LIMITED_INFORMATION` is refused and
    `OpenProcessToken` gets no handle. **With the lists above (design,
    to be measured in #77):** the launcher still works, and the
    program and an earlier logon get no open of the launcher's
    process beyond `SYNCHRONIZE` (the `OWNER RIGHTS` 0x100000), while
    it runs and after it exits, and an earlier logon gets no open of
    a launcher thread beyond
    `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (`OWNER RIGHTS`
    0x100800; in particular no `THREAD_RESUME`,
    `THREAD_SUSPEND_RESUME`, `THREAD_SET_CONTEXT` or `WRITE_DAC`).
    What the `OWNER RIGHTS` masks leave is information only, as a
    file's `READ_CONTROL` is (below); an `OpenThreadToken` through
    `THREAD_QUERY_LIMITED_INFORMATION` meets the impersonation token's
    own list, and the launcher never impersonates (a token the program
    impersonates carries the program's default list, which gives
    another logon nothing). (0.1.3 measured
    every open tried of the process refused for the program, with the
    launcher's own
    process list of that time, SYSTEM full and `OWNER RIGHTS` with
    `SYNCHRONIZE` and `QUERY_LIMITED_INFORMATION`.)

    **What remains, every window stated** (#77 at 915199b; labels
    kept apart):
    - **from the launcher's creation until the service's lock:**
      measured 0.0–0.6 ms from `CreateProcessWithLogonW`'s return to
      the lock, over five runs, with the job's creation, its
      assignment, the UI limits and the descriptor read in between (as
      the probe notes; the design makes the job and sets its UI limits
      before the launcher, which leaves only the assignment and the
      read, and the order above, lock before grant, keeps it so), and
      0.9–1.3 ms from the kernel's creation of the process (this
      includes seclogon's own work; the creation stamp's precision is
      unknown);
    - **every thread the launcher makes between the resume and its
      thread lock,** the loader's and the Go runtime's (sysmon and
      others): measured, the launcher has 1 thread at the resume,
      107.6 ms after the create; by its own reads it has 7 at `main`
      (119 ms), 6 of them made after the resume with the runner's
      default access list (the probe called them loader threads; which
      creator made each is not shown), all 7 locked by 132 ms, and
      later 12, all with the `OWNER RIGHTS` entry. So those threads are
      open for about 25 ms (inferred; not yet attacked; to be attacked
      and measured in #77, which counts the threads by creator and
      measures the window with and without `MaxLoaderThreads=1`;
      that setting narrows only the loader's threads, not the Go
      runtime's);
    - **the launcher's token:** no new open of it after the service's
      lock (measured, above), but it is reachable through a handle
      taken in either window (a launcher thread's handle taken in the
      second reaches it too, by impersonation, for as long as that
      handle is held; step 3 above stops new opens only; whether
      impersonating an exited thread works is not measured, #77);
    - **the secret, every way of it:** through a handle taken in
      either window, a `file` or `stdin` secret is reachable too:
      through the launcher's handle to the program and through its
      standard-input read end (passed with `STARTF_USESTDHANDLES`),
      and a process with the logon SID made from such a handle can
      read `secret/` after the grant. An `env` secret differs only in
      that the value is in the launcher's memory from when the service
      sends it until the launcher exits (above), and that it sits in
      the suspended program's environment before the service's checks
      (a failed check kills the job before the program runs);
    - **the program's first thread, only in the fallback:** it is
      locked at its creation (§3 (c); design, to be measured in #77).
      If #77 shows that a list given at creation does not work, the
      launcher sets it right after `CreateProcessAsUser` returns, and
      the time from the program's creation to that lock is a window
      that must then be listed here and measured.

    A handle taken in a window persists. The condition is the same for
    each: **only a process of that runner already outside a job when
    the launcher is created** can use them, and with one it can take
    over the run. **So the logon lock holds only while no process of
    that runner has left a job.** Narrowing either window is design,
    measured in #77 before anything is built (#22151 a). **Other
    per-run objects grant the runner's SID, not the logon SID,** and
    are reachable by such a process too: the per-run desktop (0x83),
    the runner's entry on the service's window station (0x20060) and
    the report pipe (§3). The ways out, and what closes each:
    - the kill-on-close job that refuses breakaway: closed (measured);
    - a service crash between `CreateProcessWithLogonW`'s return and
      the job assignment: it leaves a suspended, unlocked launcher
      outside a job; only the elevated sweep (below) covers it, as
      far as it can identify the process (design, to be measured in
      #77; one it cannot identify is reported and keeps the slots out
      of use);
    - WMI and seclogon from a run: closed (measured, under both
      tokens; next bullet);
    - BITS and COM activation from a run: refused where tried
      (measured; the kinds tried and the tokens below); §3's caveat
      stands: a COM class whose launch permission grants Authenticated
      Users, Everyone or Users is treated as launchable;
    - scheduled tasks: creation closed (measured); changes to existing
      task files closed by design, **not measured** (owner's b on
      #21903);
    - a console or `runas` logon with a leaked runner password: **not
      closed** by the job; it rests on the password staying under the
      connector's protection (§3) and on the network and remote logon
      denies;
    - a route not listed here: not known; one that exists defeats the
      lock for that runner until the elevated `status` finds and ends
      the process (by its owner, or its token's user, below; design,
      to be measured in #77; one it cannot identify is reported and
      keeps the slots out of use).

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
    itself Modify without `DELETE` (0x1201bf), so the program cannot
    rename a run folder out of cleanup's reach (0.1.6; design, to be
    measured in #77); never the runner's SID; and an inherit-only
    `OWNER RIGHTS` entry of 0x120000 (READ_CONTROL and SYNCHRONIZE),
    so whatever the run creates there **with inherited security**
    gives its owner no `WRITE_DAC` or `WRITE_OWNER`. As SDDL:
    `D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)(A;OICI;FA;;;<service>)(A;;0x1201bf;;;<logon SID>)(A;OICIIO;0x1301bf;;;<logon SID>)(A;OICIIO;0x120000;;;OW)`
    (the probe measured the logon SID's Modify inherited onto the
    folder itself, `(A;OICI;0x1301bf;;;<logon SID>)`).
    **`work/in/`** has its own protected
    list, like `secret/`: SYSTEM, Administrators and the service, and
    that run's logon SID with read and execute only, so the inputs
    written there are read-only to the program (§6).
    **Modify is design; tool runs under these lists were measured**
    (#77 at 915199b): git (a commit included) and node work; Python's
    `tempfile.mkdtemp` **fails** (exit 1; the cause is not yet shown
    and is being measured). OpenSSH (System32, 9.5p2) refuses a key
    file owned by the service that grants read only to the logon SID
    ("bad permissions" from `ssh-keygen -y`, "Permission denied
    (publickey)" from `ssh -i`), while a key owned by the user passes;
    git's own ssh does not check. **So the `file` secret's ownership
    for ssh keys is open**, being measured in #77 (owned by the
    runner's SID with the logon SID read, SYSTEM, Administrators and
    `OWNER RIGHTS` 0x120000; the same without Administrators; the
    logon SID only). **Until it is settled, `ssh -i` with a `file`
    secret is not supported on Windows.** **Owed to the owner (no
    member text written here):** where the member learns this (a
    README text is owed). Not
    covered, said plainly: an object the program creates with its own
    protected access list (some runtimes do this for private
    folders), or a file moved in from elsewhere on the volume, keeps
    the list it was given, which may grant the runner's SID; the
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
    remove still keeps the slot out of use.
  - **Routes outside the job, as measured** (each from a run, with
    controls): WMI `ConnectServer` and seclogon were refused under both
    the program's restricted token and the launcher's unrestricted
    one; WMI through a scripting moniker (weak evidence: it exited
    with no text), WMI with security skipped, BITS and COM activation
    were tried under the restricted token only, and were refused. No
    process escaped. COM activation of a local server as the launching
    user from inside the run was refused (0x80070005, no marker
    written), while a standard user outside a job launched a server
    registered with the same launch permission (Everyone and
    Authenticated Users) and it wrote its marker (its call returned
    0x80080005, as expected for a server that registers no class), and
    an administrator's control wrote it as well (measured by
    vettid/vettid-agent#77 at 06f4230); why the run was refused is not
    shown, and only this kind of activation was tried (§3 still treats
    a broad-permission "Interactive User" class as launchable). A
    console or `runas` logon with a leaked runner password is outside
    the job by nature. None of these is covered by the job; the logon
    lock covers them only as far as the residual above allows.
  - **Scheduled tasks.** At install, before a runner first runs, each
    runner gets the deny entry `(D;CI;0x40116;;;<runner SID>)` on
    `C:\Windows\System32\Tasks` and `C:\Windows\Tasks` (add file, add
    subfolder, write EA, write attributes, WRITE_DAC). Measured with
    baselines and controls: under it, `schtasks /create`, `/xml`,
    `/ru <runner>`, the Task Scheduler's COM interface, a new task
    folder and a task in the runner's own earlier folder were refused,
    and each worked for a runner without it. The entry does not reach
    protected subfolders such as `Tasks\Microsoft`, and **existing**
    task files and folders a runner can change were found (a lower
    bound: 14 writable task files, 2 of them running as SYSTEM or a
    service, on the CI image; the measurement was stopped, owner's
    decision b on #21903). So **`install` also walks the Tasks tree and
    puts the same runner deny on every existing task file and folder
    whose access list would let that runner change it**, before a
    runner's first run (design; whether it closes every such file is
    not measured, #21903). **The service itself reads both top folders'
    descriptors before every run** (measured: it can) and refuses runs
    if a runner's entry is missing; the elevated `status` re-checks the
    whole set, and says what is missing. A refusal for a missing entry
    is kept in the service's state until `install --upgrade` or the
    repair restores it. Uninstall removes only that pairing's runners'
    entries, one by one (never a saved descriptor put back), before it
    deletes the accounts. (The probe restored a saved descriptor; that
    is a test method, not how uninstall works.)
  - **The elevated `status` and repair sweep by SID:** they end every
    process whose token has a runner's SID and that is not in a live
    run's job (an administrator can open them; measured under the
    lists before 0.1.6), and they say so: a process found there means
    something left a run's job. A slot whose runner still has such a
    process stays out of use until it is gone. **Under the 0.1.6
    lists (design, to be measured in #77):** the process lists of a
    run grant Administrators no query or terminate right, so the
    sweep enables `SeDebugPrivilege` and, through it, opens each
    process for
    `PROCESS_QUERY_LIMITED_INFORMATION|PROCESS_TERMINATE|READ_CONTROL`.
    It identifies a runner's process **by the process object's owner
    SID** (a standard user cannot set an owner other than itself),
    and, as a second source, by its token's user SID, read through
    the Administrators `TOKEN_QUERY` entry: every token list of a run
    gives Administrators `TOKEN_QUERY`, `(A;;0x8;;;BA)`, the launcher
    token's own list, the program token's own list and both token
    default lists, so that the tokens of the program's descendants
    carry it too. **Said plainly:** that token entry serves only
    processes that have not rewritten their token's list; the logon
    SID has `WRITE_DAC` on its own token, so a process can remove it.
    **It fails closed:** a process outside every live job whose owner
    is a runner, or whose owner and token both cannot be read, is
    reported (its process id, image and session) and keeps the
    slots out of use until an administrator resolves it; if
    `SeDebugPrivilege` is not held, `status` says so and the slots
    stay out of use. (In a default list the 0x8 is not mapped per
    object type: on a process it is `PROCESS_VM_OPERATION` and on a
    thread `THREAD_GET_CONTEXT`, for Administrators only, who are
    trusted here. The service's 0x101001 in the default lists is
    likewise unmapped where the object is a token: there it is
    `TOKEN_ASSIGN_PRIMARY` with `SYNCHRONIZE`, of no use without the
    privilege to assign a primary token, which the service does not
    hold, §3.) A3.10c tests check that the elevated `status` finds
    and ends a program's descendant outside a job under these lists,
    and one that has stripped the Administrators entry from its
    token's list (found by its owner), and that a missing
    `SeDebugPrivilege` is reported and keeps the slots out of use.
  - **What a run can leave, as measured:** a run cannot create a Run
    key (with no profile loaded, `HKCU` is `.DEFAULT`, and the create
    is refused) or write a file in `C:\Users\Public` (refused), so
    there is nothing to remove there. **Each run has its own temporary
    folder,** made by the service, with `TEMP`, `TMP` and
    `GetTempPath` pointing at it (measured: the run's files landed
    there, and the service deleted every entry and the folder, even one
    whose descriptor it could not read, through the folder's delete
    right). A folder a runner leaves in `%windir%\Temp` with an
    owner-only access list cannot be removed by the service (measured);
    other places a standard user can write (`C:\ProgramData`, the drive
    root and the like) are not examined. What stays there is not
    covered by the logon lock; the elevated repair removes it.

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
| Windows | `NT SERVICE\vettid-agent-<n>` (a virtual service account) | local users `vtdr-<8 hex>-1` and `-2`: console interactive logon allowed, RDP and network logon denied, no batch logon right, hidden from the sign-in screen, a random password kept only under the connector's DPAPI | a Windows service | `%ProgramData%\VettID\agent\<n>\`, owner the service SID only |
| macOS | a hidden user `_vettid<n>` | hidden users `_vettidrun<n>a` and `b` | a launchd daemon | `/Library/Application Support/VettID/agent/<n>/`, 0700 |
| Linux | a system user `vettid-agent-<n>` | system users `vettid-run-<n>-1` and `-2` | a systemd system service | `/var/lib/vettid-agent/<n>/`, 0700 |

- **Windows privileges.** Services get `SeImpersonatePrivilege` by
  default, and code holding it has known ways to SYSTEM. The service is
  installed with its privileges cut to `SeChangeNotifyPrivilege` only,
  and every run starts under the runner account through the
  secondary-logon service, in a job object. Identifying the pipe's
  client does not need the impersonation privilege. The connector's
  account is always the virtual service account (0.1.3, the owner's
  decision, GC #15936; measured on windows-2025,
  vettid/vettid-agent#53). By default it holds `SeImpersonatePrivilege`
  and lacks `SeAssignPrimaryTokenPrivilege` and
  `SeIncreaseQuotaPrivilege`, so the installer sets the service's
  required-privileges list to exactly `SeChangeNotifyPrivilege`, with no
  LSA grant, and sets `SidType` unrestricted. Measured: the service then
  starts holding only that privilege, and `CreateProcessAsUser` is
  refused (error 1314). It must hold no `SeImpersonatePrivilege`,
  `SeAssignPrimaryTokenPrivilege`, `SeIncreaseQuotaPrivilege` or
  `SeTcbPrivilege`; the service checks its own token at start and
  refuses to run, with an Event Log entry and `status` saying why, if it
  holds any privilege beyond `SeChangeNotifyPrivilege`, or if its account is in Administrators or any group beyond the defaults (the virtual account's default groups are still to be read: step 3 of vettid/vettid-agent#60 did not read them; the self-check compares with that list) (the lead's call, 0.1.3 fix round). When the service refused to start, the stub answers `status`: it reads the service's state and the Event Log entry. **Route A is
  rejected:** granting `SeAssignPrimaryTokenPrivilege` to the service
  SID through LSA works (it alone is enough; `SeIncreaseQuotaPrivilege`
  is not needed), but that privilege alone is widely treated as enough
  to reach SYSTEM (the public potato-family tools), so a compromised
  connector could likely become SYSTEM.
- **Starting a run as the runner.** Windows, in stages (the lead's
  call, 0.1.3 fix round; measured by vettid/vettid-agent#57 at
  68794ee on windows-2025, every value asserted). (a) The service starts
  the **launcher** (in an administrator-only folder) through the
  secondary-logon service: `CreateProcessWithLogonW` with the runner's
  name and password (the password the connector keeps under its DPAPI),
  `dwLogonFlags` exactly 0 (never `LOGON_NETCREDENTIALS_ONLY`, which
  would run as the connector; no profile), `CREATE_NO_WINDOW` (seclogon
  refuses `DETACHED_PROCESS` for it; the launcher is a GUI-subsystem
  executable, so the flag is ignored and not relied on, measured by
  vettid/vettid-agent#60), the run's own desktop (`lpDesktop`
  is never null), suspended, with `lpCurrentDirectory` the launcher's
  own administrator-only folder (never a run folder). Then, in this
  order (0.1.6, lock before grant; design, to be measured in
  vettid/vettid-agent#77): the service assigns it to the run's
  kill-on-close job (one job per run, made with its UI limits before
  the launcher; if
  the assignment fails, the service ends the suspended launcher
  through the handle the create returned), reads the run's logon SID
  from its as-created descriptor, **locks the launcher's process and
  first thread** (§2), then grants the SID on the run folders, with
  propagation, `secret/` excepted (§2: it and its file are granted
  only as the last step before the program's resume), and only then
  resumes it. **The job is mandatory** (the service cannot end a
  program without it), with no breakaway and the UI limits
  `JOB_OBJECT_UILIMIT_HANDLES`, `GLOBALATOMS`, `DESKTOP`,
  `READCLIPBOARD`, `WRITECLIPBOARD`, `EXITWINDOWS`, `SYSTEMPARAMETERS`
  and `DISPLAYSETTINGS`, **set when the job is made, before the
  launcher** (0.1.6; so the first window holds only the assignment
  and the descriptor read). Measured:
  CreateDesktop is denied only with them, and global atoms are separate
  only with them. A run whose job or limits cannot be set is refused.
  (b) The launcher **locks only its own token**, and **keeps the
  process list the service set** (0.1.6: the launcher sets no process
  list of its own, which would replace the service's lock of §2; the
  service's list has no entry for the logon SID, so the program, which
  holds the same logon SID, gets none). The token's list becomes
  SYSTEM full plus OWNER RIGHTS with only TOKEN_QUERY, and (0.1.6)
  Administrators `TOKEN_QUERY` (`(A;;0x8;;;BA)`, for the elevated
  sweep, §2); the token is owned by the runner, so OWNER RIGHTS
  applies to it. **The locks are
  required.** Measured (0.1.3): without the launcher's lock the
  program can open the launcher's process (VM_WRITE, CREATE_THREAD,
  WRITE_DAC) and token (DUPLICATE, IMPERSONATE, READ_CONTROL,
  WRITE_DAC, WRITE_OWNER) and copy a token with INTERACTIVE enabled,
  even after the launcher has exited and the service has closed its
  handles to it. Something keeps the dead launcher's object alive (not
  a conhost; the holder is unknown). With the launcher's own lock of
  0.1.3 (its process list SYSTEM full and OWNER RIGHTS with
  SYNCHRONIZE and QUERY_LIMITED_INFORMATION, and its token list) every
  open tried of the process and token by the program was refused
  (measured with that list). **With the service's process list and the
  launcher's token lock, the program and an earlier logon of the
  runner get no open of the launcher's process beyond `SYNCHRONIZE`
  (the `OWNER RIGHTS` 0x100000, information only), and so no handle
  to its token, while the launcher runs and after it exits** (design,
  to be measured in #77; the launcher still works, reaching itself
  through its pseudo-handle). **The launcher's own lock never covered
  its threads** (measured: an earlier logon of the same runner still
  opened most of them for `THREAD_SET_CONTEXT` after it), so (0.1.6,
  design, owner's a on #22106, to be measured in
  vettid/vettid-agent#77) the launcher **first** sets its token's
  default access list to the run's logon SID and SYSTEM (full:
  `GENERIC_ALL`, mapped per object type), the service (0x101001, as
  the program's list), Administrators 0x8 (§2) and `OWNER RIGHTS`
  0x100000 (SYNCHRONIZE only; the probe measured 0x121001 for the
  service and 0x101000 for `OWNER RIGHTS`, §2), **then sets the
  access list of every thread it already has** to the service's
  thread list
  (`D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x120801;;;<service>)(A;;0x100800;;;OW)`),
  and only then locks its token; threads it makes later get the
  default list. An earlier logon then gets no open of a launcher
  thread beyond `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION`
  (`OWNER RIGHTS` 0x100800, information only: an `OpenThreadToken`
  through it meets the impersonation token's own list, and the
  launcher never impersonates; a token the program impersonates
  carries the program's default list, which gives another logon
  nothing). The program holds the logon SID, so **after its thread
  locks and before it exits** the launcher records the ids of its
  threads, switches its default list to one without the logon SID
  and, as its last act, sets each recorded thread that is still its
  own (checked with `GetProcessIdOfThread`) to
  `D:P(A;;0x1fffff;;;SY)(A;;0x120801;;;<service>)(A;;0x100800;;;OW)`
  and reads it back; threads made after the switch carry the
  switched default list and are not set (§2, step 3: 0x1fffff on a
  thread includes `THREAD_DIRECT_IMPERSONATION`; design, to be
  measured in #77).
  The **service** has already locked the launcher's process and
  first thread before resuming it (§2). Without an `OWNER RIGHTS`
  entry the runner, as owner, keeps `READ_CONTROL|WRITE_DAC` (§2).
  The windows that remain, from the launcher's creation until the
  service's lock and every thread it makes between the resume and its
  thread lock (the loader's and the Go runtime's), and a handle taken
  in them, which persists, are the residual stated in §2 (owner's a,
  #21985, #22106, #22151).
  (c) The launcher opens and holds `cwd` (AGENT-PLAN §4.9) and builds a
  restricted token with `CreateRestrictedToken` (0.1.6, in the order
  of (f)): from the token handle it opened before its lock, and
  after it has set its own default access list ((b)), so the
  restricted token copies that list: every privilege removed but
  `SeChangeNotifyPrivilege`, and INTERACTIVE deny-only (LOCAL is
  absent on the run's desktop, so no LOCAL step is needed). It sets
  the restricted token's default access list and its own list (both
  below), then starts the program with `CreateProcessAsUser` on that
  token, **suspended** and **`DETACHED_PROCESS`**, with
  `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` limited to the standard
  handles, in the held folder, with the environment block it builds
  (holding an `env` secret, if that is the way, (d)). **The
  program's process and first thread are locked at creation (0.1.6;
  design, to be measured in #77):** the launcher passes the
  process's list in `CreateProcessAsUser`'s `lpProcessAttributes`,
  `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x101001;;;<service>)(A;;0x100000;;;OW)`,
  and the first thread's in its `lpThreadAttributes`,
  `D:P(A;;0x1fffff;;;<logon SID>)(A;;0x1fffff;;;SY)(A;;0x100802;;;<service>)(A;;0x100800;;;OW)`,
  so no other logon of the runner can open the first thread beyond
  `SYNCHRONIZE|THREAD_QUERY_LIMITED_INFORMATION` (`OWNER RIGHTS`
  0x100800; in particular no `THREAD_RESUME`,
  `THREAD_SUSPEND_RESUME`, `THREAD_SET_CONTEXT` or `WRITE_DAC`;
  information only: an `OpenThreadToken` through it meets the
  impersonation token's own list, and the launcher never
  impersonates; a token the program impersonates carries the
  program's default list, which gives another logon nothing). The
  service gets SYNCHRONIZE,
  QUERY_LIMITED_INFORMATION and TERMINATE (0x101001) on the process
  and SYNCHRONIZE, QUERY_LIMITED_INFORMATION and
  THREAD_SUSPEND_RESUME (0x100802; it needs 0x2 to resume the
  thread) on the first thread. If #77 shows that lists given at
  creation do not work, the fallback is that the launcher sets them
  right after `CreateProcessAsUser` returns, and the time between is
  a window that must be listed in §2. Measured at 915199b, before
  this: under the default list's `OWNER RIGHTS` 0x101000, 0x1000 on a
  thread is `THREAD_RESUME`, and an earlier logon resumed the
  program's suspended first thread before the service's image and job
  checks (the launcher's own resume then saw a count of 0). The
  program token's default access list (0.1.6, the per-run logon lock
  of §2), set by the launcher on the restricted token before
  `CreateProcessAsUser`, never added after start, grants that run's
  logon SID and SYSTEM (full: `GENERIC_ALL`, mapped per object type),
  the service's SID SYNCHRONIZE, QUERY_LIMITED_INFORMATION and
  TERMINATE (0x101001), Administrators 0x8 (§2: so the tokens of the
  program's descendants give the elevated sweep `TOKEN_QUERY`) and
  `OWNER RIGHTS` 0x100000 (SYNCHRONIZE only); it applies to the
  program's later threads (where 0x101001 gives the service
  `THREAD_RESUME` and `THREAD_TERMINATE`; THREAD_SUSPEND_RESUME, 0x2,
  is not given through the default list, since 0x2 on a process is
  CREATE_THREAD) and to objects the program creates without an
  access list; that is harmless. **Said plainly:** measured at
  915199b with `OWNER RIGHTS` 0x101000 in that list (the probe's list
  had no entry for the service), any logon of the runner could open
  the program's process for `PROCESS_QUERY_LIMITED_INFORMATION` (that
  open succeeded; `OpenProcessToken` on the program was refused) and
  resume its threads (measured for the first thread, #22244 item 9;
  for later threads inferred from the mask); with 0x100000 both are
  removed (design, to be measured in #77). If the service needs the
  query-limited open of the program, it holds it through its own
  entry (0x101001). The program token's own access list could not be
  read (not shown), so the launcher sets it on the restricted token
  before `CreateProcessAsUser`, exactly
  `D:P(A;;0xf01ff;;;SY)(A;;0xf01ff;;;<logon SID>)(A;;0x8;;;OW)(A;;0x8;;;BA)`
  (`TOKEN_ALL_ACCESS` to SYSTEM and the logon SID, `TOKEN_QUERY` to
  `OWNER RIGHTS` and to Administrators; design, to be measured in
  #77). **It is read back per run** from the program's actual
  primary token, not from the token the launcher built: with the
  program still suspended, the launcher opens that token through the
  logon SID's entry for `READ_CONTROL|WRITE_DAC`, reads its list
  and, if it is not exactly this list, sets it there; if that fails,
  the run is refused as "an access list" and the launcher does not
  report the program; the result is in its report (design, to be
  measured in #77). An A3.10c test checks that git's
  `safe.directory` ownership check and node's `os.userInfo` work
  under it. (d) **For an `env` secret only (0.1.6; design, to be
  measured in #77),** the launcher, before it starts the program,
  reports its logon SID and the results of its locks so far and
  waits; the service compares the SID with the as-created
  descriptor's and writes the value to the secret pipe (below), once,
  only if that early report shows every lock succeeded and the SID
  matched, then closes the pipe, before the program's resume; the
  launcher builds the program's environment block with it, starts
  the program and wipes its copy (§2 says plainly what stays open).
  The launcher then reports the program's process and thread ids and
  the run's logon SID (0.1.6), read from its own token's groups
  through the handle it opened before its lock (f), to the service,
  and **exits** after the last steps of (b). The service waits for
  the launcher's exit, reads its exit code through the launcher's
  creation handle, then closes its handles to it, and **waits until
  the job's process list is exactly the program** (a belt: the
  GUI-subsystem launcher has no conhost). **The service resumes the
  program only if the launcher's exit code, read through its
  creation handle before that handle is closed, is 0; any other
  code, a crash's or a kill's included, refuses the run as "the
  lock"** (0.1.6; design).
  In this order (0.1.6, design): it compares the reported logon SID
  with the as-created descriptor's; it checks
  `GetProcessIdOfThread(th) == pid`, `IsProcessInJob` and the
  program's image (`QueryFullProcessImageNameW`, measured possible)
  against the pinned file; **then, for a `file` secret, as the last
  step before its `ResumeThread`,** it adds the SID's entry to
  `secret/` and its file (or writes the file then; §2); then it
  resumes the program; for a `stdin` secret it writes the program's
  standard input only after that resume. The service's own read of
  the image decides; the launcher's check is a
  pre-check. **Output:** the
  service creates the standard pipes and passes them through the
  launcher's standard handles to the program (measured by vettid/vettid-agent#60: the service creates them non-inheritable and passes them with `STARTF_USESTDHANDLES` to `CreateProcessWithLogonW`; they arrive at the launcher as inheritable handles either way, and the launcher passes them in the program's handle list; output from the launcher and the program reaches the service after the launcher exits); with `DETACHED_PROCESS`
  there is no console, and no conhost exists while the program runs
  (measured: the job holds only the program). (e) The read-only folder
  check (`AccessCheck`) uses the program's token, not the launcher's.
  (f) **Order in the launcher (0.1.19, second review round):** after the
  lock, `OpenProcessToken` on itself is denied (measured by
  vettid/vettid-agent#60), so it opens its token handle **before** the
  lock, with exactly the rights its later steps need:
  `TOKEN_DUPLICATE|TOKEN_QUERY|TOKEN_ASSIGN_PRIMARY|TOKEN_ADJUST_DEFAULT|WRITE_DAC|READ_CONTROL`
  (`CreateRestrictedToken` and `CreateProcessAsUser`, the restricted
  token's handle having the same rights as the handle it is built
  from, so the program token's default and own lists are set through
  it too; the read of its logon SID; its default access list and its
  switch before exit; and the token's lock; design, the list not
  measured), and builds the program's restricted token from that
  handle (measured: INTERACTIVE deny-only, `SeChangeNotifyPrivilege`
  only). **The launcher's order (0.1.6; design, to be measured in
  #77):** open its token handle; read its logon SID; set its default
  access list; lock every thread it has; lock its token; build the
  restricted token from the handle opened before the lock (it copies
  the default list just set); set the program token's default list
  and own list on it; open and hold `cwd`; for an `env` secret,
  report its logon SID and receive the value ((d)); start the program
  suspended, with its process and first-thread lists; read back the
  program's actual token list and set it if it differs ((c)); report;
  record the ids of its threads; switch its default list to one
  without the logon SID; set each recorded thread that is still its
  own to the list without it and read it back (§2, step 3); exit.
  **The launcher's conhost
  (0.1.19; measured by vettid/vettid-agent#60 at 380958b, windows-2025,
  asserted):** with `CREATE_NO_WINDOW` the launcher has a conhost, and
  it holds an INTERACTIVE-enabled copy of the unlocked token (measured).
  It was gone by the time the program ran in every run, but that depends
  on timing, not a guarantee. **Design (the lead's call):** the launcher
  is a **GUI-subsystem executable, built with `-ldflags -H=windowsgui`**
  (not a patched binary, which would break an Authenticode signature).
  It has no console and no conhost (measured with an equivalent
  subsystem-2 binary), and the lock, the handoff, the resume, the output
  and the report work the same (measured). `CREATE_NO_WINDOW` is ignored
  for a GUI image, so nothing relies on it. Fallbacks, if ever needed:
  `FreeConsole` ends the conhost at once (measured), or the launcher
  locks the conhost's process and token (measured). **The belt (keep):**
  the service resumes the program only once the job's process list is
  exactly the program. **The report channel (the lead's call, with the
  tightening; only the content and the two refusals were measured, by
  vettid/vettid-agent#60 at 380958b):** a per-run named pipe the service
  creates before the launcher starts: a random name of at least 48 bits,
  `FILE_FLAG_FIRST_PIPE_INSTANCE`, one instance,
  `PIPE_REJECT_REMOTE_CLIENTS`; its name is on the launcher's command
  line. Its access list grants the service and that runner only, the
  runner with write-only rights (no `FILE_CREATE_PIPE_INSTANCE`, 0x4).
  The service checks that `GetNamedPipeClientProcessId` equals the
  launcher's process id, and the launcher opens the pipe with exactly
  `FILE_WRITE_DATA|SYNCHRONIZE` and
  `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`, never
  `GENERIC_WRITE`: on a pipe GENERIC_WRITE includes 0x4
  (FILE_APPEND_DATA, the same bit as `FILE_CREATE_PIPE_INSTANCE`), which
  the runner's entry withholds, so the open would be refused. The 48-bit
  name, the one instance, the write-only runner entry, the
  `GetNamedPipeClientProcessId` check and the SQOS flags are the lead's
  design, not measured. The launcher reports through it the `cwd` final
  path and whether it is listable, the lock's result, and the program's
  process and thread ids (these four measured), the read-only
  `AccessCheck` result and the image's volume serial number and file
  index (§4.9; design, not measured), and (0.1.6) the run's logon SID
  and the result of each of its new steps (its default list, its
  thread locks, the program token's own list and the program's
  process and first-thread lists, and the read-back of the program
  token's list; design, not measured); for an `env` secret its logon
  SID comes first, before the program starts ((d)). Another runner
  and a plain local user are refused both read and write (measured).
  The report is a claim: the service verifies the ids through the
  job, `GetProcessIdOfThread`, the creation time and the image, and
  the logon SID against the as-created descriptor. The standard
  handles are the program's alone. **The secret pipe (0.1.6, for an
  `env` secret only; design, not measured):** a second per-run named
  pipe the service creates before the launcher starts, written only
  by the service and read only by the launcher: a random name of at
  least 48 bits on the launcher's command line,
  `FILE_FLAG_FIRST_PIPE_INSTANCE`, the server end
  `PIPE_ACCESS_OUTBOUND`, byte mode, one instance,
  `PIPE_REJECT_REMOTE_CLIENTS`, and the server handle opened with
  `WRITE_DAC`, since the logon SID's entry is added after creation,
  with the run folders' grant, after the service's lock. That entry
  is `FILE_READ_DATA|FILE_READ_ATTRIBUTES|SYNCHRONIZE`; the launcher
  opens the pipe with exactly that and
  `SECURITY_SQOS_PRESENT|SECURITY_IDENTIFICATION`. The service checks
  `GetNamedPipeClientProcessId` against the launcher's id, and sends
  the value only if the launcher's early report shows every lock
  succeeded and the SID matched ((d)). After its one write the
  service closes the pipe, before the program's resume (the program
  holds the same logon SID). The value is kept only in buffers that
  are wiped after use, in the service and in the launcher (in Go,
  never in a `string`). The pipe is not in the program's handle
  list. **Failure handling (the lead's
  call):** the launcher never starts the program unless its token
  lock, its default access list, its lock of every thread it has and
  (0.1.6) the program token's own list all succeeded, and never
  reports the program unless the read-back of the program's actual
  token list succeeded (a failure is "an access list"); the
  program's
  process and first-thread lists are given in `CreateProcessAsUser`
  itself, so if they cannot be set the program is not created (in the
  fallback of (c), the launcher ends the program and never reports
  success unless they were set); and it reports each result. Its
  last steps come after its report: a failed switch of its default
  list, or a failed set or read-back of a recorded thread, makes it
  exit with a failure code. **The service resumes the program only
  if the launcher's exit code, read through its creation handle
  before that handle is closed, is 0; any other code, a crash's or a
  kill's included, refuses the run as "the lock"** ((d); an A3.10c
  test kills the launcher after its report). On any
  failure, or on a timeout, the service closes the job (which kills
  everything in it), removes the station entry and the desktop, and
  refuses the run with the NEW §11 text "The program could not be
  started safely (<step>)."; `status` and the Event Log name the
  step. The failures covered: the launcher's token lock or an access
  list failing; the restricted token or `CreateProcessAsUser`
  failing; the launcher exiting without a report; ids that fail
  `GetProcessIdOfThread`, `IsProcessInJob` or the image check; the job
  not coming down to exactly the program within 5 s; `ResumeThread`
  returning a count other than 1; (0.1.6) the launcher's default list,
  its thread locks, the program token's own list, or the program's
  process or first-thread list failing; the reported logon SID
  differing from the descriptor's (the service removes the grants it
  made and closes the job; if a grant's removal fails, the slot's
  cleanup removes the folders, and the slot stays out of use if that
  fails); the grant to the secret (or its writing) failing; for an
  `env` secret, the launcher's early SID report missing or
  mismatched, the secret pipe's client not being the launcher, or the
  value's write failing; the read-back of the program's token list
  failing; the launcher's exit code other than 0 (a failed switch of
  its default list, a failed set or read-back of a recorded thread,
  a crash or a kill). Then the slot goes through its
  usual cleanup. **The setup
  steps before the launcher starts (the lead's call):** the desktop,
  the station entry, the report pipe (its creation, or a client
  process id that is not the launcher's), (0.1.6) the secret pipe for
  an `env` secret, the output pipes, and the job with its UI limits
  and its assignment; (0.1.6) and, while the
  launcher is held suspended, the read of its as-created descriptor
  (failing, or giving not exactly one `S-1-5-5-x-y` entry), the service's
  lock of the launcher's process or first thread failing, and a grant
  to a run folder failing. A failure in any of them refuses the run
  with the same NEW text, naming the step, and whatever was made is
  removed. **The new steps' names (0.1.6):** each maps to a `<step>`
  name already in AGENT-PLAN §11's approved entry, and no new member
  text is added: the descriptor read (or not exactly one SID), a run
  folder's or the secret pipe's grant, the launcher's default list,
  the program token's own list (set or read back) and the secret's
  grant are "an access list"; only the service's process or thread
  lock, the launcher's token and thread locks, its last switch and
  thread set (any exit code other than 0), and, in the fallback of
  (c), a failed set of the program's process or first-thread list
  are "the lock"; a failed `CreateProcessAsUser`, which carries the
  program's process and first-thread lists, is "the start", and so
  are the secret's writing and, for an `env` secret, the secret
  pipe's creation or client check and the value's write; the
  SID mismatch, early or late, is "the launcher's report". If removing
  the 0x20060 station entry or closing the desktop after a run fails,
  the slot stays out of use and `status` names it.
  Every handle the connector creates is non-inheritable. Measured
  (0.1.3, under the lists of that time): the launcher builds the
  restricted token and starts the program on it with no privilege;
  the program runs as exactly the runner, and git, node, npm (through
  `cmd.exe`), ssh and python run as the program. Under the final
  lists of §2 (0.1.6, measured at 915199b), git and node work,
  Python's `tempfile.mkdtemp` fails and `ssh -i` with a service-owned
  key is refused; the rest is being measured in #77. The call starts
  `seclogon` on demand, so the installer leaves it alone (Manual is its
  default), and its default access list lets the virtual account start it
  (`OpenService(SERVICE_START)` succeeded in the probe; client
  `StartService` and a trigger start were not told apart). If the
  service cannot be started (Disabled, or an access list that does not
  allow the connector's service account, `vettid-agent-<n>`), runs are
  refused with a text telling the member's administrator to set it to
  Manual and check who may start it, and `install` warns. A runner that
  cannot sign in is refused with a text naming the reason by Windows
  error number (1385 the right is missing, 1330 the password expired,
  1909 locked, 1326 the password is wrong, 1907 the password must be
  changed, 1058 the secondary logon service is disabled, others by
  number; 1385, 1907 and 1058 measured, the rest documented). Measured:
  a runner with no batch right starts a launcher; the "never expires"
  flag overrides "must change" (1907); and the explicit
  `SeInteractiveLogonRight` grant is not strictly needed on a default
  image (Users holds it), so the grant and the check of the effective
  right stay for hardened machines. The
  runner accounts are granted `SeInteractiveLogonRight` explicitly
  (`install` checks the effective right), denied RDP logon
  (`SeDenyRemoteInteractiveLogonRight`) and network logon
  (`SeDenyNetworkLogonRight`), re-checked only by the elevated `status` and at install and upgrade (an administrator can read LSA rights; the service, with ChangeNotify only, cannot: `LsaEnumerateAccountRights` returns STATUS_ACCESS_DENIED, 0xC0000022, measured by vettid/vettid-agent#60; not measured: a network-logon attempt with the runner's password should fail with 1385, and RDP denial cannot be checked that way), not
  denied interactive logon (a runner also denied it was refused in the
  probe, error 1385) and not granted the batch logon right (measured: a
  run starts without it). Their passwords are random, meet the local complexity policy
  (`install` checks it) and never expire. A process that guesses a
  password can lock a runner, a denial of service only; `status` says the
  runner is locked. **Said plainly:** the launcher's token has INTERACTIVE enabled, LOCAL absent and BATCH absent (measured, vettid/vettid-agent#57). The program gets INTERACTIVE as deny-only, which closes
  Windows' default DCOM launch for "Interactive User" servers (a
  cross-session path to the member's session) and anything else granted
  to Interactive users. **It does not close every such server
  (measured):** a class with the machine's default launch permission is
  refused (0x80070005), but a class whose launch permission grants
  Authenticated Users, Everyone or Users passes the launch check
  (0x80080005, measured); treat it as launchable, as the Interactive
  User, in the member's session. Under the 0.1.3 list the program
  could read the launcher's token groups through TOKEN_QUERY
  (inferred from the lock's grant, not measured), which is
  information only; under the 0.1.6 list the launcher's process
  grants the program no query right, so its token is out of reach
  once its threads have lost the logon SID (§2, step 3; design, to
  be measured). No VettID access list uses
  Interactive users to mean the member. A console or `runas` session
  as a runner (a leaked password) reaches what any standard local
  account reaches and the
  pairing's shares; it does not reach the connector's keys. The
  service cannot see such processes (0.1.6), so they do not keep the
  slot out of use. The per-run logon lock (§2) refuses them every
  run's secret and the opens of the program that were tried (§2 lists
  them; the program's query-limited open and `THREAD_RESUME` on its
  threads were not refused under the measured `OWNER RIGHTS`
  0x101000, measured for the first thread and inferred from the mask
  for later ones, and the specified 0x100000 removes both, design to
  be measured), **except** that, already being outside a job, such a
  process can open that runner's next launcher in the windows of §2
  (from its creation until the service's lock, measured 0.0–0.6 ms
  from the create's return; every thread the launcher makes between
  the resume and its thread lock, the loader's and the Go runtime's,
  about 25 ms, inferred) and
  take it over, and with it that run's secret (accepted by the owner,
  #21985 a, #22106 a and #22151 a). The elevated `status` finds and
  ends them, by the process's owner or its token's user (§2; design,
  to be measured in #77); one it cannot identify is reported and
  keeps the slots out of use.
  Denying network logon blocks loopback NTLM as the runner (`\\localhost`
  shares, WMI over the network). The logon audit is documented to show
  type 2 logons for runs (not measured). Its profile is never
  loaded: resetting a profile and its registry hive needs an
  administrator. Instead `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`,
  `TEMP` and `TMP` point at fresh folders of that run, removed after
  it. Each run gets its own **desktop in the service's window
  station** (measured: the connector's virtual account cannot create a
  window station; access denied, and a create with a null name returns
  the service's own). The runner's entry on that station is **0x20060**
  (READ_CONTROL, WINSTA_ACCESSGLOBALATOMS, WINSTA_EXITWINDOWS), the
  measured minimum (0x37F, 0x2003A and 0x2005A fail), removed after the
  run; it is never 0xF037F, which would give WRITE_DAC and WRITE_OWNER
  on the shared station. **The service adds and removes each runner's
  station entry under one lock, and never saves and restores the
  station's access list (0.1.6):** measured by vettid/vettid-agent#77,
  concurrent edits lost and left entries, and a save-and-restore
  around one run drops the entry of a run still going. The job's UI
  limits stop clipboard, atom and handle sharing. The per-run
  desktop's access list is SYSTEM, the service's SID, and that
  runner's SID, with the runner's entry exactly 0x83
  (DESKTOP_READOBJECTS, DESKTOP_CREATEWINDOW and
  DESKTOP_WRITEOBJECTS; measured by vettid/vettid-agent#60 at 380958b
  as the narrowest that lets user32 and ole32 initialize: without
  READOBJECTS or WRITEOBJECTS user32 fails, and without CREATEWINDOW
  ole32 is refused; no standard right is needed, and HOOKCONTROL,
  JOURNALRECORD, JOURNALPLAYBACK, ENUMERATE, CREATEMENU and
  SWITCHDESKTOP are never granted). The desktop is closed after the
  run, and the connector creates no windows on the shared station.
  Window messages between processes on the run's desktop are untried
  (low risk: a detached program has no peer window in its job, and
  other desktops are out of reach). Without a desktop, programs that
  load user32 fail at start (0xC0000142). `lpDesktop` is never null; a
  null desktop is documented to add the run's logon SID to the
  connector's desktop access list (documented, not measured). Without a
  loaded profile, the run's `HKEY_CURRENT_USER`
  falls back to `.DEFAULT`, and programs that ask Windows for their
  known folders (rather than reading the variables) may fail; such
  programs are noted as unsupported until a profile mechanism is
  tested.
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
- **Where a run's files live.** A run's `work/`, `tmp/` and `secret/`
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
  `pair`, `forget` and `status`; §4.)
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
  their processes, the logon-right entries, the shares' ACL entries and
  the state directory, after overwriting the state file. The virtual
  account's profile stays "in use" for over a minute after the service
  is deleted, so the uninstaller retries its removal later or says it is
  left. What is left
  behind is checked on Windows here and listed in the README.
- **Program files** go in an administrator-only place: `Program Files`
  on Windows (the service's `ImagePath` quoted), `/usr/local/libexec`
  (root-owned) on Linux, `/Library` on macOS. The installer checks every
  folder up the path, as the `--run-path` rule does.
- **Upgrade** replaces the program files (administrator-only folders)
  and restarts the service; the state stays. The stub and the service
  exchange their versions on connect; a mismatch is refused with a
  plain text (NEW, §8) rather than half working.
- **Logs** go to the system log (Windows Event Log, `os_log`, the
  journal) under the pairing's name. Other users of the computer can
  read those logs, so they hold only the pairing's name, the tool,
  the outcome code and a resolved program path, never arguments,
  `cwd`, variable names or values. They are readable by the member, never with
  a value, code, SAS or email address in them (AGENT-PLAN §4.7).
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
`forget` and `status`, never for tools: on Windows by the client's
token (the Administrators group enabled, high integrity or above,
System included), on Linux and macOS by peer uid 0. The service refuses
`pair` and `forget` from the member's normal process (`status` needs no
elevation, §5). Every failed check refuses the connection,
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
  alternative is always running, which changes both.
- **Locking the computer** does not end a stub (the agent app keeps
  running). Nothing changes: runs and proxies go on, and the vault's
  own lock and hold rules (AGENT-PLAN §4.4) still apply.
- **When the stub leaves** (the client closes, the member logs off or
  locks the computer): runs started for that stub go on to their own
  time limit, and their redacted answers are kept for AG9's 10 minutes.
  Proxies close, since only the agent that opened them uses them.
- **Sleep and resume, and a wrong clock.** After a resume, or a jump in
  the system clock, the service treats its access session as unknown
  until a `vault.status` answers. It never shows or uses it as live on
  its own clock alone (AGENT-PLAN §4.4, VAULT-MESSAGING §6.8). Runs and
  proxies wait for that answer.
- **Runs outlive a crash on macOS.** Windows job objects and systemd
  units end a run's processes with the service. On macOS a run started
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
        keeps that handle and opens every output entry relative to it,
        so the reparse check and the reads hit the same folder. Design,
        from Windows' semantics, not measured; an A3.10d test.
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
    - **Writing them**: the stub writes into the folder the member chose
      for that item (in the binding). It creates each file new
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
  job, confirmed empty, then closed, together with the per-run logon lock
  the owner chose on 2026-12-01, Ground Control #21814 b, so that a
  process which left a job cannot reach a later run, except by
  opening that runner's next launcher in the windows the owner
  accepted on 2026-12-02: from its creation until the service's lock,
  and every thread it makes between the resume and its thread lock,
  the loader's and the Go runtime's (a handle taken then persists),
  Ground Control #21985 a, #22106 a and #22151 a; §2);
- **7 a:** `pair`, `forget` and `share` need an administrator;
- **8 a:** hardened profiles plus pinned control files, as a general
  mechanism for non-coding agents too;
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
