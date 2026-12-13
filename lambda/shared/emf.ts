/**
 * One count in the namespace VettID/MemberApi, without dimensions, through
 * the embedded metric format (a log line, no PutMetricData right). The
 * alarms are in lib/stacks/member-api-stack.ts.
 */
export function count(metric: string, value: number, now = Date.now()): void {
  console.log(JSON.stringify({
    _aws: { Timestamp: now, CloudWatchMetrics: [{ Namespace: 'VettID/MemberApi', Dimensions: [[]], Metrics: [{ Name: metric, Unit: 'Count' }] }] },
    [metric]: value,
  }));
}
