import * as cdk from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as events from 'aws-cdk-lib/aws-events';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import { JOBS_NAMESPACE, JOB_DONE, JobName } from '../../lambda/shared/job-done';
import { AppConfig, resourceName } from '../config';

/**
 * Template metadata on an alarm: the logical id of the schedule it watches.
 * test/job-alarms.test.ts fails for a scheduled Lambda no alarm names.
 */
export const COVERS = 'vettid:covers-schedule';

export function coversSchedule(alarm: cloudwatch.Alarm, rule: events.Rule): void {
  (alarm.node.defaultChild as cloudwatch.CfnAlarm).addMetadata(COVERS, cdk.Stack.of(rule).getLogicalId(rule.node.defaultChild as events.CfnRule));
}

export interface SilentJobAlarmProps {
  /** Its stage names the alarm. */
  readonly config: Pick<AppConfig, 'stage'>;
  /** The schedule that runs the task. */
  readonly rule: events.Rule;
  /** The task, as its handler names it in jobDone(). */
  readonly job: JobName;
  /** What does not happen while it is silent. */
  readonly means: string;
  readonly period: cdk.Duration;
  /** Periods in a row without a finished run. */
  readonly periods: number;
}

/**
 * Alarms when a scheduled task has not finished a run for `periods` periods
 * (lambda/shared/job-done.ts). Missing data breaches, so a new alarm is in
 * ALARM until the task's first finished run.
 */
export function silentJobAlarm(scope: Construct, id: string, p: SilentJobAlarmProps): cloudwatch.Alarm {
  const alarm = new cloudwatch.Alarm(scope, id, {
    alarmName: resourceName(p.config, `job-silent-${p.job}`),
    alarmDescription: `No finished run of the job "${p.job}" for ${p.periods} x ${p.period.toHumanString()}: it fails, times out, is not started, or could not do part of its work. Meanwhile ${p.means} (RUNBOOK "Background jobs"). OK when a run finishes.`,
    metric: new cloudwatch.Metric({ namespace: JOBS_NAMESPACE, metricName: JOB_DONE, dimensionsMap: { Job: p.job }, statistic: 'SampleCount', period: p.period }),
    threshold: 1,
    comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
    evaluationPeriods: p.periods,
    datapointsToAlarm: p.periods,
    treatMissingData: cloudwatch.TreatMissingData.BREACHING,
  });
  coversSchedule(alarm, p.rule);
  return alarm;
}

/**
 * Alarms on any failed run of a function fed by a table stream. It cannot
 * see a stream that is not read at all (no run, so no error): the RUNBOOK's
 * check after a deploy looks at the event sources.
 */
export function streamJobAlarm(scope: Construct, id: string, p: { config: AppConfig; fn: lambda.IFunction; name: string; means: string }): cloudwatch.Alarm {
  return new cloudwatch.Alarm(scope, id, {
    alarmName: resourceName(p.config, `job-errors-${p.name}`),
    alarmDescription: `The stream job "${p.name}" failed. The stream retries a record 3 times, then gives up on it (alarm ${resourceName(p.config, 'stream-failures')}): ${p.means}. An OK means no new failure, not that the email went out (RUNBOOK "Background jobs").`,
    metric: p.fn.metricErrors({ statistic: 'Sum', period: cdk.Duration.minutes(5) }),
    threshold: 1,
    comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    evaluationPeriods: 1,
    treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
  });
}

/**
 * Where the stream jobs' event sources report the records they gave up on,
 * and its alarm. A message names the function, the shard and the sequence
 * numbers, never the record itself (no personal data); the record stays in
 * the stream for 24 hours.
 */
export function streamFailures(scope: Construct, config: AppConfig): { queue: sqs.Queue; alarm: cloudwatch.Alarm } {
  const queue = new sqs.Queue(scope, 'StreamFailures', {
    queueName: resourceName(config, 'stream-failures'),
    encryption: sqs.QueueEncryption.SQS_MANAGED,
    enforceSSL: true,
    retentionPeriod: cdk.Duration.days(14),
  });
  const alarm = new cloudwatch.Alarm(scope, 'StreamFailuresAlarm', {
    alarmName: resourceName(config, 'stream-failures'),
    alarmDescription: 'A stream job gave up on a record after 3 retries: an email was not sent or a name change was not handled. The queue\'s message names the function and the record\'s place in the stream, which keeps it for 24 hours (RUNBOOK "Background jobs"). OK when the queue is empty.',
    metric: queue.metricApproximateNumberOfMessagesVisible({ statistic: 'Maximum', period: cdk.Duration.minutes(5) }),
    threshold: 1,
    comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    evaluationPeriods: 1,
    treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
  });
  return { queue, alarm };
}
