# Vault warning emails on a queue (design)

Status: built (this note is kept in step with the code). Scope: the emails of `vault-alarms` (a
copied credential, a deleted vault) and of `vault-names` (a changed name).
`members-stream` and `vault-notices` stay as they are (section 10).

## 1. Why

Today each job sends from the vaults table's stream and keeps everything it
needs to finish on the vault row. A newer alarm or name change overwrites the
row, so the jobs grew an owed item, a per-vault lock around every step, a
15-minute check that re-reads rows and the owed item, a 7-day rule, and logic
that takes a settled row as evidence of an email. With a queue, each email is
its own durable message from the moment it is known, and the row no longer
has to remember it.

## 2. The flow

```
vaults stream ──filter──▶ vault-alarms / vault-names  (the hand-off; filters unchanged)
                              │ 1. the row's own work, as far as it must precede the message
                              │ 2. SQS SendMessage
                              │ 3. clear the mark, conditional on alarm_id or seq
                              ▼
                     SQS standard queue  vettid-org-mail-jobs  (SSE-SQS)
                              │ event source, batch size 1, partial batch responses
                              ▼
                     mail-jobs worker: claim, read member, reserve, send, audit, record
                              │ after maxReceiveCount (about 3 days)
                              ▼
                     vettid-org-mail-jobs-dlq  (alarm at depth ≥ 1; operator redrive)
```

**A function, not EventBridge Pipes.** The hand-off is more than a hop: for a
deleted vault it writes the tombstone and removes the pointer and the vault
row, and for a name it applies the change under the per-member lock. A pipe
cannot do that work, so a function stays whatever Pipes allows. (Whether a
pipe could read the cross-account stream at all is not verified, and does
not matter for this choice.) The existing functions keep their filters,
retries, `stream-failures` destination and alarms; they stop sending.

**Alarms.** The hand-off always queues from the stream record's own image:
the alarm it names, with no check against the live row, and however old the
record is (no 10-minute rule for alarms: an old record may name an alarm the
row no longer holds). It takes no lock: every record of a pending alarm,
the host's lease renewals included, queues it again, and the worker's claim
makes that one email. Only the clearing of
the mark is conditional on `alarm_id`, so a newer alarm on the row keeps its
own mark. For `vault_deleted`, after the message is queued: the tombstone,
the pointer row and the vault row as today (or `alarm.handled_at` while the
attachment sweep is pending; the follow-up filter is unchanged).

**Names.** `name_change_applied.notice_pending` stays, with one meaning:
"applied, message not yet queued". apply() sets it in the same write that
applies the change. After SendMessage succeeds, it is cleared, conditional
on `vault_id` and `seq`. Every names hand-off run for a member first queues
any notice still pending on that member's row, before it applies anything
newer. A crash between apply and SendMessage, followed by a newer change or
a deleted row, then cannot lose the email; the `member.name_change` audit
entry is written where it is today, by the run that settles the notice,
once (`audited_at`), before the message is queued. The pending notice is found from the
stream image's `user_guid` (the member row is read for it), before the
check against the live vault row that ends a run as claimed elsewhere, so a
deleted or replaced row does not skip it.

**A pending notice is found from every path**, not only through the vault
row: (1) the stream record's image, before the 10-minute rule that leaves
an old request to the sweep and before the live-row check; (2) the
sweep's own source of members with a pending notice, below; (3) the
member's next names run. A run that finds the member busy (another run
holds the lock) while the member has a notice pending fails, to be tried
again, instead of ending as a success. A failed SendMessage, and a failed
removal of the marker after it (tried twice), fail the run: queueing again
is harmless, since the worker sends each email once. The applied-name
audit entry is written once, by (`user_guid`, `vault_id`, `seq`) and the
change's time.

**The members source of the sweep.** `apply()` also sets two top-level
attributes of the member row, `name_notice_pending: "y"` and
`name_notice_at` (epoch seconds), in the same write; the marker's removal
clears them with it. They are the keys of a sparse GSI of the members
table, `notice-index` (keys only): a member is in it exactly while its
notice is pending. The 15-minute sweep Queries the index (one small
partition, oldest first) beside the scan of the vaults table, and queues
each notice older than 10 minutes under the member's lock. A scan of the
members table with a filter was considered and not chosen: it reads the
whole table every 15 minutes, a cost that grows with the members, where
the index reads only what is pending. A notice that is still pending after
30 minutes is counted in `VaultNameChangesWaiting` (alarm unchanged), and
`VaultNameNoticeOldestAge` reports how long the oldest has waited. With
this source there is no accepted gap: a sweep run that crashes between
apply and SendMessage leaves a notice the next sweep finds by the member,
whatever has become of the vault row.

**Message body** (JSON, `v: 1`), never logged by any function:
- alarm: `{type: "vault_alarm", vault_id, user_guid, kind, alarm_id, at,
  enqueued_at}`;
- name change: `{type: "name_change", user_guid, vault_id, seq,
  changed_at, enqueued_at}` (`changed_at`: the member row's
  `name_changed_at` when the email was queued, the date of the change).

No address and no names are in a message. The worker reads the address from
the member row at send time, `from` from `name_change_applied` when its
`vault_id` and `seq` match, and `to` from the member row's names. If a newer
change has been applied since (30 days at least, `NAME_CHANGE_INTERVAL_MS`),
the old names are gone: the worker then sends the email without the names
("the name on your VettID account was changed on <date>", the date from
`changed_at`), which still
tells the member.

SSE-SQS on both queues. The rights are the roles' own (identity policies,
one account): the two hand-off roles may only send (`sqs:SendMessage`), and
the worker's event source receives. The queue policy only denies non-TLS
requests, so it does not stand in the way of the operator's redrive
(`StartMessageMoveTask`) from the DLQ. Retention: 14 days on both queues
(the DLQ's retention counts from the message's first enqueue time: a
message moved there after about 3 days of attempts has about 11 days left,
and a message that waits for a stopped worker is not dropped silently
before the backlog alarms, which fire within 30 minutes and 6 hours, are
answered). A redrive gives the message a new enqueue time and receive
count (SQS's redrive documentation), so the end-to-end age is measured
from the envelope's own `enqueued_at`.

## 3. At most one duplicate window

The worker, per message:
1. **Claim:** conditional update of `mail-sent#<kind>#<id>` in the
   ratelimits table (`<id>`: `vault_id#alarm_id`, or
   `user_guid#vault_id#seq`: `seq` counts per vault and starts at 1 in a
   member's new vault, so an email is one change in one vault) to `{state:
   "sending", lease_until, by: <a UUID for this attempt>}`, allowed when the
   item is absent, or `sending` with an expired lease, or `by = :me`. A
   `done` record whose `expires_at` has passed (the table's TTL deletes
   late) is treated as absent: a second conditional update claims it and
   clears the old fields. If it
   is `done` (the one terminal state, with `mailed` and `reason`): delete
   the message; when its reason is `suppressed` and it is not yet marked
   `audited`, first write that one audit entry (stable `ts_id`) and mark it.
   If another attempt holds a live lease: set this message's visibility to
   the lease's remaining time, and report it failed.
2. **Read the member and build the email** (no member, or no address:
   audited as not mailed, `done`; a failed read is retried), and an email
   that has had 2 unknown outcomes already is finished `unknown_outcome`
   here instead of sent (below). No slot has been taken yet.
3. **Reserve the daily slot** (alarm emails, 4 per vault per UTC day),
   last, only under the claim, by the UTC day of this attempt (a retry on
   the next day reserves that day's slot, and the earlier day's, if kept,
   expires with its item): `ADD ids :id` on `vault-alarm-mail#<vault>#<day>`,
   condition `attribute_not_exists(ids) OR size(ids) < :max OR contains(ids,
   :id)`. Refused: audited as not mailed, recorded `done` with reason
   `rate_limited` (conditional on `by = :me`), message deleted. A send that
   SES answered with a client error (HTTP status 400 to 499: nothing was
   accepted) releases the slot (`DELETE ids :id`) and the claim (lease
   ended); a slot that cannot be released fails the message (retried) and
   the claim is released all the same. Any other result (a timeout, a
   network error, no status; also an SDK error that carries a 2xx status,
   as a response that could not be read does, or a 5xx) is an unknown
   outcome: the slot and the claim stay, so the retry waits for the lease
   and finds its own slot (`contains(ids, :one)` lets it in on the same day
   though the day is full). Claiming first matters: a
   duplicate that arrives on a later day finds `done` and never reaches the
   count, so it cannot write over a record of a sent email.
4. **Send** through SES, with the worker's own SES client: `maxAttempts`
   1, so no send is repeated inside the SDK.
5. **Audit**, one entry per email: its `ts_id` is
   `<time>#mail#<kind>#<id>`, where the time is the email's own (the
   alarm's ULID time; the change's time), never the queue's, so duplicate
   messages, producer duplicates and retries write one entry. The write is
   conditional on the entry's absence; an entry written as not mailed is
   replaced when the email is sent by a later try. Every alarm email is
   audited; a name-change email only when it is not mailed
   (`member.name_change_not_mailed`), since the change itself was audited
   by the hand-off (as before); a name email sent later than an entry that
   said not mailed corrects it (`member.name_change_mailed`). The write
   ends with the call's deadline (the abort signal goes to DynamoDB).
6. **Record** `state: "done", mailed: true`, conditional on `by = :me` and
   the record being `sending`, `expires_at` 30 days; tried up to 3 times.
   A claim lost by then (another attempt holds it) returns the message for
   retry, not as done.

The window: SES has no idempotency key, and a send and a DynamoDB write
cannot be one transaction. The main trigger is a **SES call that times out
after SES may already have accepted the email**: the worker cannot tell, so
the message fails and is sent again after the lease. A crash between steps 3
and 5, a failed audit (step 4), or step 5 failing three times, has the same
effect. That is the only
window, and the minimum for a design that must not lose an email: not
sending again after an unknown outcome loses the email whenever the send in
fact failed. It is bounded: every unknown outcome is counted on the record
(`unknown_count`), and after 2 the email is finished `done`, `mailed:
false`, reason `unknown_outcome`, audited, with the metric
`MailJobsUnknownOutcome` and an alarm, and never sent again: a third try
would only add duplicates, and the operator is told to look at SES. The claim closes the window a standard queue would add: two
deliveries of one message, or two messages for one event (stream retries,
the sweep), running at once.

## 4. No loss

**Stream → queue.** The mark stays on the row until the message is queued.
A failed SendMessage fails the record: the event source retries it (3 times,
bisecting), then sends its position to `stream-failures` (alarm). Behind
that:
- the **sweep**: the hand-off functions' 15-minute schedule hands off again
  every row whose mark is more than 10 minutes old. It sends no email. For
  names it runs apply under the per-member lock, as the stream does. The
  alarm sweep also keeps the deleted-vault follow-up scan (rows `deleted`,
  handled, no sweep pending). Per-row errors are logged and counted; the
  sweep emits `VaultAlarmsWaiting` and `VaultNameChangesWaiting` as today,
  with their alarms, because a row the hand-off cannot queue shows nowhere
  else;
- an **IteratorAge** alarm (over 1 hour) on both stream event sources.

What can still be lost: a copied-credential alarm whose SQS sends kept
failing, on every stream retry and every sweep, until a newer alarm
overwrote its row. That takes SQS unavailable for the whole time, and it
alarms (the hand-off's errors, `MailEnqueueFailures`, the waiting alarm).
The owed item covered this case; it is dropped.

**Queue → send.**
- The worker's timeout is 60 seconds and its event source's batch size is
  1: no message is "not started", no receive is spent while another
  message is worked, and one run is one message's calls.
- Every AWS call has a deadline that covers the whole call, response body
  included (an `AbortSignal` per call, beside `AWS_REQUEST_TIMEOUT_MS`): 4
  seconds in the worker (`MAIL_CALL_DEADLINE_MS`), at most 10 calls per
  message (the longest path: the claim, the read of the record, the claim
  over an expired record, the member, the slot, the send, the audit, the
  record's 3 tries), so 10 × 4 = 40 seconds stays inside the timeout; in the
  hand-offs, `AWS_CALL_DEADLINE_MS` on their clients
  (lambda/shared/deadline.ts), 10 seconds: it ends a call that hangs, its
  body included; it does not bound the run, whose calls are more than the
  timeout allows at that length. A run that Lambda ends leaves its mark
  (and, for names, its lock expires), so it is tried again.
- Visibility timeout 6 minutes (six times the function timeout); the claim's
  lease is the same.
- Partial batch responses: one failing message does not return the batch.
- A failed attempt backs the message off: visibility 1, 2, 4, 8, then 15
  minutes, the step taken from the message's `ApproximateReceiveCount`. `maxReceiveCount` 300 is about 3 days of attempts; then the
  message is in the DLQ. A malformed body fails the same way; nothing is
  sent to the DLQ directly.

## 5. SES refusals and throttles

The owner's decision (late warnings are sent):
- Late warnings are sent. The body names the event's time (`at`, or the
  change's time), which is used only for that text.
- Throttles, other transient errors, and refusals (`MessageRejected`: the
  address, or our own sender identity) are retried as in section 4 for
  about 3 days. Refusals are still counted (`VaultAlarmMailsRefused`,
  `NameChangeMailsRefused`, alarms unchanged).
- Then the message is in the DLQ (alarm), and an operator redrives it once
  the cause is fixed. There is no give-up that audits and deletes.
- `REFUSED_FOR_S` and its 24-hour give-up are removed.
- Staging only: a setting (`MAIL_REFUSED_GIVE_UP`, on in staging, never in
  production) gives a refusal up at once, because the SES sandbox refuses
  every address it has not verified: audited as not mailed (reason
  `rejected`), recorded `done`, message deleted. Production follows the
  policy above as the owner decides.

An alarm of a kind the hand-off cannot read is queued with kind
`unknown`, and fails in the worker like any unknown kind.

Not mailed at once, audited and recorded `done`: no member row or no
address (a read that succeeded and found nothing: an account deleted
since; a failed read is retried), or the daily limit. An unknown kind is
not audited away: it fails like any error and reaches the DLQ (a version
gap between the hand-off and the worker), to be redriven after the deploy. Age is measured
from queue time (`enqueued_at`, or SQS's `SentTimestamp`), never from the
host's `at`.

## 6. Ordering and replacement

Each alarm and name change is its own message; messages need no order.
- A copied-credential alarm is sent however late (section 5).
- A deleted vault: sent. The notice is about the deletion itself.
- A name change superseded by a newer one: both are sent, the older without
  names if its names are gone (section 2).

## 7. Alarms

- `mail-jobs-dlq`: DLQ depth ≥ 1.
- `mail-jobs-retrying`: the worker writes `MailJobsRetrying` (EMF) on every
  failed attempt, with the message's age since the envelope's `enqueued_at`
  (a redrive gives the queue message a new enqueue time); the alarm fires
  when the maximum reaches 30 minutes. This is needed because
  `ApproximateAgeOfOldestMessage` leaves out messages received 3 or more
  times. The metric has a datapoint only when an attempt fails, and the
  longest backoff is 15 minutes, so the alarm looks at 4 five-minute
  periods (20 minutes) and fires on 1 of them, so that it does not flap
  between attempts. That queue metric gets an alarm too (over 30 minutes),
  for a worker that does not run at all.
- `mail-jobs-stuck`: visible plus in-flight messages above 0 for 6 hours
  running (72 of 72 five-minute periods). It works when the worker is
  stopped (the messages stay visible) and when it runs and fails every
  attempt (they are in flight or in backoff), and it fires long before the
  queue's 14-day retention could drop a message. The queue publishes no
  data when it is idle, which is read as fine (not breaching).
- `mail-jobs-unknown-outcome`: `MailJobsUnknownOutcome`, at 1 in an hour
  (section 3).
- `MailEnqueueFailures` from the hand-off when SendMessage fails, alarm at ≥
  1 in 15 minutes; the hand-off error alarms, `stream-failures` and the
  IteratorAge alarms (section 4).
- The worker's own `Errors` and `Throttles`, ≥ 1 in 5 minutes, as
  `streamJobAlarm` does for the stream functions: a worker that crashes on
  every run writes no retry metric.
- `vault-alarms-waiting`, `vault-names-waiting` from the sweep, and the
  sweep's #745 run line and silent alarm, stay.
- The refusal alarms stay.

A sent email whose record could not be written stays in the queue and is
retried: it shows in `MailJobsRetrying`, not in the queue's age metric.

## 8. What goes from #747's code

- The owed item (`vault-alarm-owed`), `owe`, `unowe`, `release`, the `done`
  fallback, and the per-vault alarm lock.
- `notice()`'s claimed-elsewhere and late-image branches, and the
  row-as-evidence logic.
- From the 15-minute check: the mail logic, the owed source and the 7-day
  rule. The sweep of section 4 stays.
- `vault-alarm-sent#` becomes the worker's `mail-sent#…` with a claim; the
  daily count `vault-alarm-mail#` moves to the worker.
- In `vault-names`: `given_up`, the give-up audit and its retry logic;
  `notice_pending` keeps the reduced meaning of section 2.
- RUNBOOK: the owed-alarm sections, the 7-day step, and "what can still be
  lost" are rewritten. A suppression becomes a conditional write by hand
  of the record `done` with `mailed: false`, reason `suppressed` (allowed
  when the record is absent, or `sending` with an expired lease), then
  letting the message arrive (or redriving it from the DLQ): the worker
  deletes it and writes the one audit entry (step 1 of section 3). The
  snippet writes no audit itself.

**The row marks stay.** `alarm_pending` and `name_change_pending` are the
host's signal and the sweep's source. The hand-off clears them once the
message is queued, conditional on the same `alarm_id` or `seq`;
`alarm_pending` goes with `alarm.handled_at` (the deletion follow-up reads
it). `alarm.emailed_at` is no longer written; nothing reads it.

## 9. Card items 3 and 5

- Per-call deadlines including the response body: apply, to the worker and
  the hand-off (section 4).
- "A sent email whose cleanup failed counts as still waiting": applies, as
  `MailJobsRetrying` (section 7).

## 10. Not in scope

- `members-stream` (welcome and account-deletion emails) would fit the
  queue, but no newer event overwrites its row, so it does not have the
  problem. It could move later as a small change.
- `vault-notices` is a daily schedule with one record per notice: no stream
  and no overwritten row. The queue does not fit.

## 11. Migration (staging only)

Production has no vaults yet. On staging, at deploy:
- rows with a mark set are handed off by the first sweep;
- the first deploy has the worker's event source **disabled**
  (`-c mailWorkerDisabled=true`); the migration runs; a plain deploy then
  enables it. The order is migrate, then enable the worker: nothing is read
  from the queue before the old outcomes are the worker's records. (The
  hand-off does not check the old records: it has no right to read them and
  would carry that code for a one-time cut-over.)
- a one-off script first turns the old writer's outcomes into the worker's
  `done` records: every old `vault-alarm-sent#` record (mailed, not mailed,
  suppressed) and an owed entry's own `done` outcome, written only where
  the worker has no record. An alarm that was mailed or suppressed before
  is therefore not queued, nor mailed, again;
- then it queues one message per owed alarm no outcome covers, and removes
  only the entries it migrated (carried over or queued), each conditional
  on still being the same alarm; an entry that failed stays. `user_guid`
  and the ids are validated; an entry that is not readable is left and
  counted. The item itself is left (it holds nothing else);
- members with `name_change_applied.notice_pending` (or `given_up`) are
  queued by their next names run or the sweep's members source; the script
  queues the rest, with the job's own code (audit if not audited, queue,
  remove the marker, under the member's lock). Notices set before the index
  existed carry no index attributes: the script finds them by a scan, once.
  An old outcome that was not audited is carried over without an audit
  entry (the old writer retried its audit until it was written).

## 12. Size, risk, grants and tests

**Size:** 1 to 1.5 weeks including reviews.

**Risk:** medium. The hand-off order (work, queue, then clear) and the claim
carry everything. The hand-off touches vault deletion, so the code gets the
blind review pair.

**Grants:** the hand-off roles lose SES, `vault-alarm-sent#*` and
`vault-alarm-owed`, and gain `sqs:SendMessage` on the queue. The names
job also gains `Query` on the members table's `notice-index` (its one
partition). The worker gets SES for the configured From address only (in
production the sender's identity, in a sandbox stage any identity, since
the recipients' are named too), `GetItem` on members limited to `email`,
`first_name`, `last_name` and `name_change_applied` (its reads project
them), `PutItem` on audit, and on the ratelimits table `GetItem` and
`UpdateItem` on the leading keys `mail-sent#*` (every write of a record is
an update) and `UpdateItem` on `vault-alarm-mail#*`.

**Tests:**
- no loss: SendMessage fails, so the mark stays; the sweep queues it once
  the failure clears;
- no loss: names, a crash between apply and SendMessage, then a newer
  change: the next hand-off queues the older notice first; both emails go;
- no loss: the row is replaced right after the hand-off: the first alarm's
  email still goes;
- one window: SES times out after accepting: one more send and no more;
  two deliveries at once: one email; a lease held elsewhere: the visibility
  is set to its remainder;
- the order: a duplicate on a later day finds `done` and touches no count;
  a refused slot is recorded `rate_limited` under the claim;
- the daily slot: reserved before the send, released when it fails, and a
  fifth alarm that day is not mailed;
- suppression: a hand-written `done` is respected and audited once; it is
  refused while a live lease is held;
- staging: a sandbox refusal is given up at once with the setting on, and
  retried with it off; an unknown kind reaches the DLQ unaudited; a failed
  member read is retried, not recorded as no member;
- the names hand-off queues a pending notice even when the live row is
  replaced or gone;
- retries: a refusal backs off and reaches the DLQ after maxReceiveCount;
  `MailJobsRetrying` carries the age; a malformed body fails until the DLQ;
- batch size 1 and the call deadlines' sum inside the timeout (the
  stack test);
- the email is one alarm of a vault or one change in a vault: a done
  record of an old vault's change 1 does not swallow the new vault's;
  an expired record is claimed afresh;
- only a clear refusal releases: 200, 500 and no status keep the claim and
  the slot; 400 releases; two unknown outcomes finish the email unsent;
- the slot is last: failed member reads take none, a missing member
  releases none;
- one audit entry per email, replaced when sent later; the abort signal
  goes to the audit's write;
- the names sweep: a pending notice with no vault row is found by the
  index, a busy member with a notice is a retry, and the marker is removed
  only for its own change and vault;
- the stack: SSE-SQS, the queue policy (including the redrive), visibility
  six times the function timeout, partial batch responses,
  `maxReceiveCount`, the grants, and every alarm above, including the
  worker's errors and throttles.
