/** The mail-jobs worker (docs/MAIL-JOBS-QUEUE.md). Placeholder: every message stays queued. */
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => ({
  batchItemFailures: event.Records.map((r) => ({ itemIdentifier: r.messageId })),
});
