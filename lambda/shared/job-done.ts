/**
 * The line a scheduled job writes when a run finishes: metric VettID/Jobs
 * JobDone = 1, dimension Job, through the embedded metric format (a log
 * line, no PutMetricData right). Each scheduled task has an alarm on its
 * absence (lib/constructs/job-alarms.ts), the one signal that covers every
 * way a job can stop: an error, a timeout, throttling, a disabled schedule.
 * So it is written last, and only by a run that did its work: never in a
 * `finally`, and not after a part of it failed (what counts is each handler's).
 */
export const JOBS_NAMESPACE = 'VettID/Jobs';
export const JOB_DONE = 'JobDone';

/** The scheduled tasks, by the name in the Job dimension and in the alarm's name. */
export const JOBS = {
  verifications: 'verifications',
  cleanupDaily: 'cleanup-daily',
  cleanupRequests: 'cleanup-requests',
  cleanupStartOver: 'cleanup-start-over',
  vaultAttempts: 'vault-attempts',
  vaultNotices: 'vault-notices',
  vaultAlarmsWaiting: 'vault-alarms-waiting',
  vaultNamesWaiting: 'vault-names-waiting',
  mailingListSweep: 'mailing-list-sweep',
  vaultScaler: 'vault-scaler',
  vaultManifestSync: 'vault-manifest-sync',
} as const;
export type JobName = (typeof JOBS)[keyof typeof JOBS];

export function jobDone(job: JobName, now = Date.now()): void {
  console.log(JSON.stringify({
    _aws: {
      Timestamp: now,
      CloudWatchMetrics: [{ Namespace: JOBS_NAMESPACE, Dimensions: [['Job']], Metrics: [{ Name: JOB_DONE, Unit: 'Count' }] }],
    },
    Job: job,
    [JOB_DONE]: 1,
  }));
}
