# Vault warning emails on a queue (design)

Status: proposal, before any code. Scope: the emails of `vault-alarms` (a
copied credential, a deleted vault) and of `vault-names` (a changed name).
`members-stream` and `vault-notices` stay as they are (section 10).

## 1. Why

Today each job sends from the vaults table's stream and keeps everything it
needs to finish on the vault row. A newer alarm or name change overwrites the
row, so the jobs grew an owed item, a per-vault lock around every step, a
15-minute check that re-reads rows and the owed item, a 7-day rule, and logic
that takes a settled row as evidence of an email. Each repair opened another
corner. With a queue, each email is its own durable message from the moment
it is known, and the row no longer has to remember it.

## 2. The flow

Today: vaults stream (vault account) → filtered event sources → the
`vault-alarms` and `vault-names` functions, which send, audit, and clear the
row's mark.

Proposed:

```
vaults stream ──filter──▶ vault-alarms / vault-names (hand-off, unchanged filters)
                              │ 1. SQS SendMessage (the email, self-contained)
                              │ 2. the row's own work (below), then clear the mark
                              ▼
                     SQS standard queue  vettid-org-mail-jobs
                              │ event source, batch 10, partial batch responses
                              ▼
                     mail-jobs worker: claim, send, audit, record
                              │ after maxReceiveCount
                              ▼
                     vettid-org-mail-jobs-dlq (alarm at depth ≥ 1)
```

**A function, not EventBridge Pipes.** The stream is in the vault account and
is read today by a cross-account Lambda event source mapping. A pipe reads a
source in its own account (to confirm before the code), so it would have to
live in the vault account and send across accounts, with a second set of
policies and a second deploy. The
existing hand-off functions keep their filters, their `stream-failures`
destination and their alarms; they only stop sending.

**The row's own work stays in the hand-off.** It is not email:
- `vault-alarms`, for `vault_deleted`: after the message is queued, the
  tombstone, the pointer row and the vault row as today (or `handled_at`
  while the attachment sweep is pending; the follow-up filter is unchanged).
- `vault-names`: the name change is applied (member row, its own audit,
  `name_change_result` on the vault row, the account snapshot) as today,
  under the per-member lock. The email message is queued after the member
  row is written and before the vault row's mark goes.

**Message body** (JSON, version field `v: 1`):
- alarm: `{type: "vault_alarm", vault_id, user_guid, kind, alarm_id, at}`;
- name change: `{type: "name_change", user_guid, vault_id, seq, from:
  {first_name, last_name}, to: {first_name, last_name}, changed_at}`.

The address is never in the message: the worker reads it from the member row
at send time, which is also the address the member has now. The names are
personal data. The queue and the DLQ use SSE-SQS (no key policy to get
wrong; access is by the queue policy, which admits only the two hand-off
roles to send and the worker's role to receive, and denies non-TLS).
Retention: 4 days on the queue (the give-up is at 24 hours, section 5), 14
days on the DLQ. Recommendation: SSE-SQS; a customer-managed KMS key only if
we want CloudTrail per decrypt, which nothing asks for today.

## 3. At most one duplicate window

The worker, per message:
1. **Claim.** Conditional put of `mail-sent#<kind>#<id>` in the ratelimits
   table (`<id>`: `vault_id#alarm_id`, or `user_guid#seq`): create it as
   `{state: "sending", lease_until, by: messageId}` if it does not exist or
   is `sending` with an expired lease. If it says `sent` or `given_up`:
   delete the message, nothing else. If another delivery holds a live
   lease: report the item failed (it comes back after the lease).
2. **Send** through SES.
3. **Audit** with a stable `ts_id` (`<at>#mail#<kind>#<id>`, conditional,
   a repeat is a no-op), as `audit(..., once)` does since #747.
4. **Record:** `state: "sent"` (or `given_up`), conditional on our claim,
   `expires_at` 30 days. Retried in the call up to 3 times.

The window: SES has no idempotency key, and a send and a DynamoDB write
cannot be one transaction. If the worker dies, or step 4 fails three times,
after SES accepted the email, the claim's lease expires and a redelivery
sends again. That is the only window, and it is the minimum for any design
that must not lose an email: closing it would mean not sending again after a
crash, which loses the email when the crash came before the send. The claim
removes the other window that a standard queue opens: two deliveries of one
message, or two messages for one event (the stream's retries, the sweep),
running at once.

A step 4 that keeps failing leaves the message in the queue, so the email
counts as still waiting (the age alarm, section 7) until it is recorded.

## 4. No loss

**Stream → queue.** The hand-off sends the message before it clears the
mark; a failed send fails the record. The event source retries (3 times,
bisecting), then writes the record's position to `stream-failures`, which
alarms. Two more nets, both cheap:
- the mark stays on the row until the message is queued, and a slim
  15-minute **sweep** (the hand-off functions' existing schedule) hands off
  again every row whose mark is more than 10 minutes old. It sends nothing
  itself and takes no lock; the claim makes a second message harmless;
- the sweep's run line and silent alarm (#745) stay.

So a stream record dropped after its retries, or expired unread after 24
hours, is still found while its mark is on the row. What is still lost: an
alarm whose row a newer alarm overwrote before any hand-off ran for it (the
stream record failed for good, or expired, within that time). That is the
one case the owed item covered; it needs both the stream down past its
retries and a second alarm on the same vault in that time, and it alarms
(`stream-failures`). Recommendation: accept it and drop the owed item.

**Queue → send.**
- The worker's timeout is 30 seconds. Every AWS call has a deadline that
  covers the whole call, response body included (an `AbortSignal` with a
  deadline per call, beside today's `AWS_REQUEST_TIMEOUT_MS`), so a hung read
  cannot outlast the function.
- Visibility timeout 3 minutes (six times the function timeout), and the claim's
  lease is the same 3 minutes.
- Partial batch responses (`ReportBatchItemFailures`): one bad message does
  not return the batch.
- On a failure the worker sets the message's visibility to back off: 1, 2,
  4, 8, then 15 minutes. `maxReceiveCount` 120 covers the 24 hours of
  section 5 with room, so the DLQ only gets what the code cannot handle
  (a malformed body is sent to the DLQ at once).
- The worker event source's maximum concurrency is 5, which keeps us under
  the SES send rate.

## 5. SES refusals and throttles

- Throttling and other transient errors: the message fails and backs off
  (section 4).
- `MessageRejected` (the address, or our own sender identity): counted
  (`VaultAlarmMailsRefused`, `NameChangeMailsRefused`, alarms unchanged) and
  retried the same way.
- Once the event is 24 hours old (`at`, `changed_at`), any failed send gives
  up: an audit `vault.alarm_email` with `mailed: false` (or
  `member.name_change_not_mailed`), `reason` `rejected` or `send_failed`, the
  error's name, then the record `given_up`, then the message is deleted.
- No member row, no address, an unknown kind, or the daily limit of 4
  alarm emails per vault: audited as not mailed at once, recorded
  `given_up`.

## 6. Ordering and replacement

Each alarm and each name change is its own message, so a newer one replacing
the row no longer matters, and messages need no order.
- **A copied-credential alarm** is sent however late, within the 24 hours:
  it was a real event.
- **A deleted vault:** sent. The notice is about the deletion itself; the
  row being gone is expected.
- **A name change superseded by a newer one:** both are sent, each with its
  own from and to. Each is a change to the member's account that they
  should know of, and changes are at least 30 days apart
  (`NAME_CHANGE_INTERVAL_MS`), so a burst cannot happen.
- **A message older than the 24 hours on arrival** (a stuck queue): given up
  and audited, not sent. A warning a day late is more confusing than useful,
  and the audit shows what happened.

## 7. Alarms

- `mail-jobs-dlq`: DLQ depth ≥ 1.
- `mail-jobs-backlog`: `ApproximateAgeOfOldestMessage` over 30 minutes. It
  replaces `vault-alarms-waiting` and `vault-names-waiting`.
- Enqueue failures: the hand-off functions' error alarms and
  `stream-failures`, as today; plus a `MailEnqueueFailures` metric from the
  hand-off when SendMessage fails, with an alarm at ≥ 1 in 15 minutes.
- The refusal alarms stay. The sweep keeps its #745 run line and silent
  alarm; the worker, which runs on events, has none: the backlog alarm is
  its "not running" signal.

## 8. What goes from #747's code

- The owed item (`vault-alarm-owed`), `owe`, `unowe`, `release`, and the
  `done` fallback.
- The per-vault alarm lock, and `notice()`'s claimed-elsewhere and
  late-image branches.
- From the 15-minute check: the scan's mail logic, the owed source, the
  7-day rule, and the row-as-evidence logic. What stays is the sweep of
  section 4.
- `vault-alarm-sent#` and `vault-alarm-mail#` (the daily count) move to
  the worker; the sent record becomes `mail-sent#…` with a claim.
- In `vault-names`: `notice_pending`, `given_up` and the give-up audit's
  retry logic (the worker's give-up replaces them); the apply path stays.
- RUNBOOK: the owed-alarm sections, the suppression snippet's owed-item
  notes, and "what can still be lost" are rewritten for the queue. A
  suppression becomes "write the record `given_up` by hand", which the
  worker respects.

**The row marks stay.** `alarm_pending` and `name_change_pending` are the
host's signal that something needs doing, and the sweep's source. The
hand-off clears them, conditional on the same `alarm_id` or `seq`, once the
message is queued: `alarm_pending` goes with `alarm.handled_at` (the
deletion follow-up reads it). `alarm.emailed_at` is no longer written,
because the hand-off does not know when the email went; nothing reads it
(MEMBER-API is updated).

## 9. Card items 3 and 5

- **Per-call deadlines, response body included:** they apply, to the worker
  and the hand-off (section 4).
- **"A sent email whose cleanup failed counts as still waiting":** it
  applies in a new form. The message stays in the queue until the record
  is written, so the backlog alarm counts it (section 3).

## 10. Not in scope

- `members-stream` (the welcome and account-deletion emails) would fit the
  same queue, but its one row never gets overwritten by a newer event, so it
  does not have the problem. Leave it; it could move later as a small change.
- `vault-notices` is a daily schedule over release rows with one record per
  notice: no stream, no overwritten row. The queue does not fit; leave it.

## 11. Migration (staging only)

Production has no vaults yet. On staging, at deploy:
- rows with a mark set are handed off by the first sweep;
- the owed item's entries: a one-off script queues one message per entry,
  then removes the item. A message whose old `vault-alarm-sent#` record says
  it was audited is dropped by the script, not queued;
- members with `name_change_applied.notice_pending`: the same script queues
  their message and removes the marker.
The old sent records then expire on their own.

## 12. Size, risk and tests

**Size:** about a week of work. A new worker (~250 lines), the hand-offs
shrink by about half, the stack (the two queues, policies, the event source,
4 alarms), the RUNBOOK and MEMBER-API rewritten, the migration script.

**Risk:** medium. The hand-off order (queue first, then clear) and the claim
are what everything rests on; both are small and tested. The cross-account
stream source does not change.

**Tests:**
- no loss: SendMessage fails, so the record fails and the mark stays; the
  sweep hands it off once the failure clears;
- no loss: the row is replaced right after the hand-off: the first alarm's
  email still goes;
- one window: the worker dies after SES accepted (the record write throws):
  the redelivery sends once more and no more; two deliveries at once: one
  email;
- refusals: `MessageRejected` backs off, then gives up at 24 hours with one
  audit; a malformed body goes straight to the DLQ;
- name changes: two changes, two emails; a repeat stream record, one;
- the stack: queue encryption, visibility timeout at least six times the
  function timeout, partial batch responses, `maxReceiveCount`, the DLQ and
  the alarms.
