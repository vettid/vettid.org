import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { secret } from '../shared/secrets';
import { createApp } from './app';
import { DynamoStore } from './dynamo-store';

/**
 * The snack service's Lambda (snacks.vettid.org/api/*, behind CloudFront;
 * docs/SNACKS.md). The HTTP API's own URL is public, so every request
 * without CloudFront's origin-verify header is refused.
 */
const env = (name: string): string => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
};

const app = createApp({
  store: new DynamoStore(env('SNACKS_TABLE')),
  origin: `https://${env('SNACKS_HOST')}`,
  originSecret: () => secret(env('ORIGIN_VERIFY_SECRET_ARN')),
  // Route, status and outcome only: never a header, body, key or proof.
  log: (line) => console.log(JSON.stringify(line)),
});

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> => app(event);
