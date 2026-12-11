import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { S3Client } from '@aws-sdk/client-s3';

/**
 * A function that must end on its own before its timeout (the mail jobs:
 * lib/stacks/member-api-stack.ts) sets AWS_REQUEST_TIMEOUT_MS: a DynamoDB or
 * SES call that hangs then fails after that long, instead of running into
 * the function's timeout. The SDK tries a call up to 3 times.
 */
export function requestTimeout(): { requestHandler?: { requestTimeout: number; connectionTimeout: number; throwOnRequestTimeout: true } } {
  const ms = Number(process.env.AWS_REQUEST_TIMEOUT_MS);
  // Without throwOnRequestTimeout the SDK only logs a warning.
  return Number.isFinite(ms) && ms > 0 ? { requestHandler: { requestTimeout: ms, connectionTimeout: Math.min(3000, ms), throwOnRequestTimeout: true } } : {};
}

// One client of each per container, created at cold start.
export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient(requestTimeout()), {
  marshallOptions: { removeUndefinedValues: true },
});
export const cognito = new CognitoIdentityProviderClient({});
export const ses = new SESv2Client(requestTimeout());
export const s3 = new S3Client({});

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

/** Physical table names are fixed (`vettid-org-<thing>`), passed in as env. */
export const table = {
  members: () => env('TABLE_MEMBERS'),
  invites: () => env('TABLE_INVITES'),
  terms: () => env('TABLE_TERMS'),
  subscriptions: () => env('TABLE_SUBSCRIPTIONS'),
  subscriptionTypes: () => env('TABLE_SUBSCRIPTION_TYPES'),
  audit: () => env('TABLE_AUDIT'),
  ratelimits: () => env('TABLE_RATELIMITS'),
  magicLinks: () => env('TABLE_MAGIC_LINKS'),
  vaults: () => env('TABLE_VAULTS'),
  vaultInstances: () => env('TABLE_VAULT_INSTANCES'),
  vaultRequests: () => env('TABLE_VAULT_REQUESTS'),
  vaultReleases: () => env('TABLE_VAULT_RELEASES'),
};
