/**
 * DynamoDB Local for the tests of code whose expressions must be what
 * DynamoDB accepts (the mail-jobs worker): every call goes to a real
 * DynamoDB Local, so a reserved word left unaliased, an expression
 * attribute name or value no expression uses, or a malformed expression
 * fails the test as it would fail in AWS.
 *
 * Run it locally (any container engine; the image CI uses):
 *
 *   podman run -d --rm --name ddb-local -p 127.0.0.1:8000:8000 docker.io/amazon/dynamodb-local:3.3.1
 *   DYNAMODB_LOCAL_ENDPOINT=http://127.0.0.1:8000 npx jest --maxWorkers=2 test/lambda/mail-jobs.test.ts
 *   podman stop ddb-local
 *
 * Without DYNAMODB_LOCAL_ENDPOINT these suites fail, locally as in CI, so
 * they are never skipped without notice. To skip them on purpose (no
 * container at hand), set MAIL_JOBS_SKIP_DDB_LOCAL=1: they are then skipped
 * with a warning. CI runs the same image as a service container
 * (.github/workflows/ci.yml) and never sets it.
 *
 * `LocalDdb` wraps the code's own DocumentClient: each call is logged and
 * goes to DynamoDB Local, except where a test injects what DynamoDB Local
 * cannot produce (a failed call, a lost response, an SDK retry of a write
 * that had happened, a call that waits). Each test gets tables of its own.
 */
import { randomUUID } from 'node:crypto';
import { CreateTableCommand, DeleteTableCommand, DynamoDBClient, type CreateTableCommandInput } from '@aws-sdk/client-dynamodb';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

export const ENDPOINT = process.env.DYNAMODB_LOCAL_ENDPOINT;
const SKIP = process.env.MAIL_JOBS_SKIP_DDB_LOCAL === '1' && !process.env.CI;
if (!ENDPOINT && !SKIP) throw new Error('DYNAMODB_LOCAL_ENDPOINT is not set: these tests run against DynamoDB Local (test/lambda/ddb-local.ts says how; MAIL_JOBS_SKIP_DDB_LOCAL=1 skips them)');
if (!ENDPOINT) console.warn('MAIL_JOBS_SKIP_DDB_LOCAL=1: the DynamoDB Local suites are skipped');

/** `describe`, or `describe.skip` without DynamoDB Local. */
export const describeLocal: jest.Describe = ENDPOINT ? describe : describe.skip;

/**
 * Points every DynamoDB client made from here on at DynamoDB Local, with
 * dummy credentials. Call before the code under test is loaded.
 */
export function useLocal(): void {
  Object.assign(process.env, {
    AWS_ENDPOINT_URL_DYNAMODB: ENDPOINT ?? 'http://127.0.0.1:1',
    AWS_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: 'local',
    AWS_SECRET_ACCESS_KEY: 'local',
  });
  delete process.env.AWS_PROFILE;
  delete process.env.AWS_SESSION_TOKEN;
}

type Item = Record<string, any>;
export interface Call { op: 'get' | 'put' | 'update' | 'delete' | 'scan' | 'query'; table: string; input: any; opts?: any }

const OPS = new Map<unknown, Call['op']>([[GetCommand, 'get'], [PutCommand, 'put'], [UpdateCommand, 'update'], [DeleteCommand, 'delete'], [ScanCommand, 'scan'], [QueryCommand, 'query']]);
export const boom = () => Object.assign(new Error('boom'), { name: 'ProvisionedThroughputExceededException' });

/** A table: its logical name, its key, and what else DynamoDB Local needs to make it. */
export interface TableSpec { name: string; key: string; sort?: string; indexes?: { name: string; key: string; sort?: string }[] }

export class LocalDdb {
  readonly calls: Call[] = [];
  /** Every UpdateExpression DynamoDB Local evaluated (it answered, or refused the condition). */
  readonly evaluated: { update: string; condition?: string }[] = [];
  /** Return true for a call to fail it without sending it. */
  fail: (c: Call) => boolean = () => false;
  /** Return true for a call whose write happens and whose answer is lost (it throws after). */
  lostResponse: (c: Call) => boolean = () => false;
  /**
   * Return true for a request whose write happens and whose answer is lost
   * under the SDK's own retry (a retryable TimeoutError inside its retry
   * loop): a client that retries sends it again. Gets the request's input.
   */
  lostUnderRetry: (input: any) => boolean = () => false;
  /** Return true for a call the SDK sends twice (an answer lost, then a retry): the second answer counts. */
  repeat: (c: Call) => boolean = () => false;
  /** Runs before a call is sent (a concurrent writer); a promise it returns is awaited first. */
  before: (c: Call) => void | Promise<unknown> = () => undefined;

  private readonly raw = DynamoDBDocumentClient.from(new DynamoDBClient({ endpoint: ENDPOINT, region: 'us-east-1', credentials: { accessKeyId: 'local', secretAccessKey: 'local' } }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  /** Logical name → physical name in DynamoDB Local (unique per test). */
  readonly names = new Map<string, string>();
  private readonly specs = new Map<string, TableSpec>();

  constructor(specs: TableSpec[]) {
    for (const s of specs) this.specs.set(s.name, s);
  }

  /** Makes this test's tables; returns logical → physical names, for the code's environment. */
  async create(): Promise<Record<string, string>> {
    const run = randomUUID().slice(0, 8);
    for (const s of this.specs.values()) {
      const physical = `${s.name}-${run}`;
      const attrs = new Map<string, 'S' | 'N'>([[s.key, 'S']]);
      if (s.sort) attrs.set(s.sort, 'S');
      for (const ix of s.indexes ?? []) { attrs.set(ix.key, 'S'); if (ix.sort) attrs.set(ix.sort, 'S'); }
      const input: CreateTableCommandInput = {
        TableName: physical,
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [...attrs].map(([AttributeName, AttributeType]) => ({ AttributeName, AttributeType })),
        KeySchema: [{ AttributeName: s.key, KeyType: 'HASH' }, ...(s.sort ? [{ AttributeName: s.sort, KeyType: 'RANGE' as const }] : [])],
        ...(s.indexes?.length ? {
          GlobalSecondaryIndexes: s.indexes.map((ix) => ({
            IndexName: ix.name,
            KeySchema: [{ AttributeName: ix.key, KeyType: 'HASH' as const }, ...(ix.sort ? [{ AttributeName: ix.sort, KeyType: 'RANGE' as const }] : [])],
            Projection: { ProjectionType: 'ALL' as const },
          })),
        } : {}),
      };
      await this.raw.send(new CreateTableCommand(input));
      this.names.set(s.name, physical);
    }
    return Object.fromEntries(this.names);
  }

  /** The clients this routed, with their own `send`: `drop()` gives it back, so wrappers never stack over tests. */
  private readonly installed: { client: { send: (...a: any[]) => Promise<any>; middlewareStack?: any }; send: (...a: any[]) => Promise<any>; own: boolean }[] = [];

  async drop(): Promise<void> {
    for (const { client, send, own } of this.installed.splice(0).reverse()) {
      if (own) client.send = send;
      else delete (client as { send?: unknown }).send; // its class's send again
      client.middlewareStack?.remove('localDdbLostUnderRetry');
    }
    for (const physical of this.names.values()) await this.raw.send(new DeleteTableCommand({ TableName: physical })).catch(() => undefined);
    this.names.clear();
  }

  private logical(physical: string): string {
    for (const [l, p] of this.names) if (p === physical) return l;
    return physical;
  }

  /** Routes `client.send` through this: logged, injected failures, then DynamoDB Local. */
  install(client: { send: (...a: any[]) => Promise<any>; middlewareStack?: any }): void {
    const own = client.send;
    this.installed.push({ client, send: own, own: Object.prototype.hasOwnProperty.call(client, 'send') });
    const real = own.bind(client);
    if (client.middlewareStack) {
      // Inside the SDK's retry loop (the deserialize step): the write is done, then its answer is lost.
      client.middlewareStack.remove('localDdbLostUnderRetry');
      client.middlewareStack.add((next: any) => async (args: any) => {
        const out = await next(args);
        if (this.lostUnderRetry(args.input)) throw Object.assign(new Error('answer lost'), { name: 'TimeoutError' });
        return out;
      }, { step: 'deserialize', name: 'localDdbLostUnderRetry' });
    }
    client.send = async (cmd: any, opts?: any) => {
      const op = [...OPS].find(([C]) => cmd instanceof (C as any))?.[1];
      const c: Call = { op: op ?? 'get', table: this.logical(cmd.input.TableName), input: cmd.input, opts };
      this.calls.push(c);
      const waits = this.before(c);
      if (waits instanceof Promise) await waits;
      if (this.fail(c)) throw boom();
      const send = async () => {
        try {
          const out = await real(cmd, opts);
          if (op === 'update') this.evaluated.push({ update: cmd.input.UpdateExpression, condition: cmd.input.ConditionExpression });
          return out;
        } catch (e) {
          if (op === 'update' && (e as Error).name === 'ConditionalCheckFailedException') this.evaluated.push({ update: cmd.input.UpdateExpression, condition: cmd.input.ConditionExpression });
          throw e;
        }
      };
      if (this.repeat(c)) await send().catch(() => undefined);
      const out = await send();
      if (this.lostResponse(c)) throw boom();
      return out;
    };
  }

  /** Reads and writes of the test itself: not logged, never failed. */
  async item(table: string, key: string | Item): Promise<Item | undefined> {
    const spec = this.specs.get(table)!;
    return (await this.raw.send(new GetCommand({ TableName: this.names.get(table), Key: typeof key === 'string' ? { [spec.key]: key } : key, ConsistentRead: true }))).Item;
  }
  async seed(table: string, item: Item): Promise<void> {
    await this.raw.send(new PutCommand({ TableName: this.names.get(table), Item: item }));
  }
  async remove(table: string, key: string): Promise<void> {
    await this.raw.send(new DeleteCommand({ TableName: this.names.get(table), Key: { [this.specs.get(table)!.key]: key } }));
  }
  async all(table: string): Promise<Item[]> {
    const out: Item[] = [];
    let start: Item | undefined;
    do {
      const page = await this.raw.send(new ScanCommand({ TableName: this.names.get(table), ConsistentRead: true, ExclusiveStartKey: start }));
      out.push(...(page.Items ?? []));
      start = page.LastEvaluatedKey;
    } while (start);
    return out;
  }
}
