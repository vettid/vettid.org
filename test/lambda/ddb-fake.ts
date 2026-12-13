/**
 * A small in-memory DynamoDB for tests that need real state: it evaluates
 * the conditions and the update expressions the jobs send, instead of
 * matching their text, and refuses what DynamoDB refuses (an unknown
 * expression throws; so does an expression attribute name or value that no
 * expression uses, or one an expression uses and the call does not give). Every write to a watched table is kept as a stream
 * record. `fail` makes calls fail for as long as the test wants.
 */
import type { AwsStub } from 'aws-sdk-client-mock';
import { DeleteCommand, GetCommand, PutCommand, QueryCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';

type Item = Record<string, any>;
export interface Call { op: 'get' | 'put' | 'update' | 'delete' | 'scan' | 'query'; table: string; input: any }

const err = (name: string, message = name) => Object.assign(new Error(message), { name });
export const boom = () => err('ProvisionedThroughputExceededException', 'boom');

export class FakeDdb {
  readonly tables = new Map<string, Map<string, Item>>();
  readonly calls: Call[] = [];
  /** The new images of the writes to `streamOf`, in order. */
  readonly stream: Item[] = [];
  /** Return true for a call to fail it. */
  fail: (c: Call) => boolean = () => false;
  /** Return true for a call whose write happens and whose answer is lost (it throws after). */
  lostResponse: (c: Call) => boolean = () => false;
  /** Runs before a call is evaluated (a concurrent writer); a promise it returns is awaited first. */
  before: (c: Call) => void | Promise<unknown> = () => undefined;
  pageSize = 100;
  /** `<table>/<index>` → the index's sort key attribute (numbers), for a Query. */
  readonly indexSort: Record<string, string> = {};

  constructor(private readonly keys: Record<string, string>, private readonly streamOf: string) {
    for (const t of Object.keys(keys)) this.tables.set(t, new Map());
  }

  item(table: string, key: string): Item | undefined { return this.tables.get(table)!.get(key); }
  seed(table: string, item: Item): void { this.tables.get(table)!.set(item[this.keys[table]], structuredClone(item)); }
  /** A write by somebody else (the host): stored, and on the stream. */
  write(table: string, item: Item): void { this.seed(table, item); this.record(table, item); }
  private record(table: string, item: Item) { if (table === this.streamOf) this.stream.push(structuredClone(item)); }

  install(ddb: AwsStub<any, any, any>): void {
    const on = (cmd: any, op: Call['op'], f: (i: any, t: Map<string, Item>, key: string) => unknown) =>
      ddb.on(cmd).callsFake((i: any) => {
        const c: Call = { op, table: i.TableName, input: i };
        this.calls.push(c);
        const go = () => {
          if (this.fail(c)) throw boom();
          checkPlaceholders(i);
          const t = this.tables.get(i.TableName);
          if (!t) throw err('ResourceNotFoundException', i.TableName);
          const key = (i.Key ?? i.Item)?.[this.keys[i.TableName]];
          const out = f(i, t, key);
          if (this.lostResponse(c)) throw boom();
          return out;
        };
        const waits = this.before(c);
        return waits instanceof Promise ? waits.then(go) : go();
      });
    const check = (i: any, row: Item | undefined) => {
      if (i.ConditionExpression && !evaluate(i.ConditionExpression, row ?? {}, i)) throw err('ConditionalCheckFailedException');
    };
    on(GetCommand, 'get', (_i, t, k) => ({ Item: structuredClone(t.get(k)) }));
    on(PutCommand, 'put', (i, t, k) => {
      // `subject` is the key of the audit table's index: no empty string.
      for (const [a, v] of Object.entries(i.Item)) if (v === '' && (a === 'subject' || a === this.keys[i.TableName])) throw err('ValidationException', `empty ${a}`);
      check(i, t.get(k));
      t.set(k, structuredClone(i.Item));
      this.record(i.TableName, i.Item);
      return {};
    });
    on(DeleteCommand, 'delete', (i, t, k) => { check(i, t.get(k)); t.delete(k); return {}; });
    on(UpdateCommand, 'update', (i, t, k) => {
      check(i, t.get(k));
      const before = t.get(k);
      const row = update(i.UpdateExpression, structuredClone(before ?? i.Key), i);
      t.set(k, row);
      this.record(i.TableName, row);
      // ReturnValues: the item as it was (none when there was none), or as it is.
      return { Attributes: i.ReturnValues === 'ALL_OLD' ? (before ? structuredClone(before) : undefined) : structuredClone(row) };
    });
    // A query on an index whose partition key is `index.key` (equality only), by its sort key ascending.
    on(QueryCommand, 'query', (i, t) => {
      const m = /^([\w#]+) = (:\w+)$/.exec(String(i.KeyConditionExpression).trim());
      if (!m) throw new Error(`fake: key condition ${i.KeyConditionExpression}`);
      const attr = m[1].startsWith('#') ? i.ExpressionAttributeNames[m[1]] : m[1];
      const want = i.ExpressionAttributeValues[m[2]];
      const sort = this.indexSort[`${i.TableName}/${i.IndexName}`];
      const rows = [...t.values()].filter((r) => r[attr] === want).sort((a, b) => (sort ? a[sort] - b[sort] : 0));
      const names = String(i.ProjectionExpression).split(',').map((s) => s.trim()).map((n) => (n.startsWith('#') ? i.ExpressionAttributeNames[n] : n));
      return { Items: rows.map((r) => structuredClone(Object.fromEntries(names.filter((n) => n in r).map((n) => [n, r[n]])))) };
    });
    on(ScanCommand, 'scan', (i, t) => {
      // A parallel scan's segment: the rows whose key hashes to it.
      const all = [...t.values()].filter((r) => i.TotalSegments === undefined || segmentOf(String(r[this.keys[i.TableName]]), i.TotalSegments) === i.Segment);
      const from = i.ExclusiveStartKey ? i.ExclusiveStartKey.n : 0;
      const names = String(i.ProjectionExpression).split(',').map((s) => s.trim()).map((n) => (n.startsWith('#') ? i.ExpressionAttributeNames[n] : n));
      const page = all.slice(from, from + this.pageSize).filter((r) => evaluate(i.FilterExpression, r, i));
      return {
        Items: page.map((r) => structuredClone(Object.fromEntries(names.filter((n) => n in r).map((n) => [n, r[n]])))),
        ...(from + this.pageSize < all.length ? { LastEvaluatedKey: { n: from + this.pageSize } } : {}),
      };
    });
  }
}

/** The segment of a parallel scan a key is in. */
export const segmentOf = (key: string, total: number) => [...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1_000_003, 7) % total;

/** DynamoDB's ValidationException for a placeholder nobody uses, or one nobody gave. */
function checkPlaceholders(i: any): void {
  const text = [i.ConditionExpression, i.UpdateExpression, i.FilterExpression, i.ProjectionExpression, i.KeyConditionExpression].filter(Boolean).join(' ');
  for (const [given, used, what] of [
    [Object.keys(i.ExpressionAttributeNames ?? {}), new Set(text.match(/#\w+/g) ?? []), 'name'],
    [Object.keys(i.ExpressionAttributeValues ?? {}), new Set(text.match(/:\w+/g) ?? []), 'value'],
  ] as const) {
    for (const g of given) if (!used.has(g)) throw err('ValidationException', `unused expression attribute ${what} ${g}`);
    for (const u of used) if (!given.includes(u)) throw err('ValidationException', `expression attribute ${what} ${u} not provided`);
  }
}

const path = (p: string, i: any) => p.split('.').map((s) => (s.startsWith('#') ? i.ExpressionAttributeNames[s] : s));
const get = (row: Item, p: string[]) => p.reduce<any>((o, k) => (o === null || o === undefined ? undefined : o[k]), row);

/** Splits at `sep` outside parentheses. */
function split(expr: string, sep: string): string[] {
  const out = [''];
  let depth = 0;
  for (let k = 0; k < expr.length; k++) {
    if (expr[k] === '(') depth++;
    if (expr[k] === ')') depth--;
    if (!depth && expr.startsWith(sep, k)) { out.push(''); k += sep.length - 1; } else out[out.length - 1] += expr[k];
  }
  return out;
}

/** `OR` of `AND`s, parentheses, comparisons, attribute_(not_)exists, size() and contains(). */
function evaluate(expr: string, row: Item, i: any): boolean {
  const any = split(expr, ' OR ');
  if (any.length > 1) return any.some((e) => evaluate(e, row, i));
  const all = split(expr, ' AND ');
  if (all.length > 1) return all.every((e) => evaluate(e, row, i));
  if (/^\(.*\)$/.test(expr.trim())) return evaluate(expr.trim().slice(1, -1), row, i);
  return [expr].every((e) => {
    const f = /^(attribute_exists|attribute_not_exists)\(([\w#.]+)\)$/.exec(e.trim());
    if (f) return (get(row, path(f[2], i)) !== undefined) === (f[1] === 'attribute_exists');
    const bw = /^begins_with\(([\w#.]+), (:\w+)\)$/.exec(e.trim());
    if (bw) {
      const a = get(row, path(bw[1], i));
      return typeof a === 'string' && a.startsWith(i.ExpressionAttributeValues[bw[2]]);
    }
    const has = /^contains\(([\w#.]+), (:\w+)\)$/.exec(e.trim());
    if (has) {
      const a = get(row, path(has[1], i));
      const v = i.ExpressionAttributeValues[has[2]];
      return a instanceof Set || (typeof a === 'object' && typeof a?.has === 'function') ? a.has(v) : typeof a === 'string' ? a.includes(v) : false;
    }
    const sz = /^size\(([\w#.]+)\) (=|<=|<) (:\w+)$/.exec(e.trim());
    if (sz) {
      const a = get(row, path(sz[1], i));
      if (a === undefined) return false;
      const n = typeof a.size === 'number' ? a.size : a.length;
      const b = i.ExpressionAttributeValues[sz[3]];
      return sz[2] === '=' ? n === b : sz[2] === '<=' ? n <= b : n < b;
    }
    const c = /^([\w#.]+) (=|<=|<) (:\w+)$/.exec(e.trim());
    if (!c) throw new Error(`fake: condition ${e}`);
    const a = get(row, path(c[1], i));
    const b = i.ExpressionAttributeValues[c[3]];
    if (b === undefined) throw err('ValidationException', c[3]);
    if (a === undefined) return false;
    return c[2] === '=' ? a === b : c[2] === '<=' ? a <= b : a < b;
  });
}

function update(expr: string, row: Item, i: any): Item {
  const set = (p: string[], v: unknown) => {
    const parent = get(row, p.slice(0, -1));
    if (parent === undefined || parent === null) throw err('ValidationException', 'document path');
    parent[p[p.length - 1]] = structuredClone(v);
  };
  for (const [, verb, body] of expr.matchAll(/(SET|REMOVE|ADD|DELETE) (.*?)(?= (?:SET|REMOVE|ADD|DELETE) |$)/g)) {
    for (const part of body.split(/, (?![^(]*\))/)) {
      if (verb === 'REMOVE') {
        const p = path(part.trim(), i);
        const parent = get(row, p.slice(0, -1));
        if (parent) delete parent[p[p.length - 1]];
      } else if (verb === 'DELETE') {
        // Elements out of a set; an empty set is no attribute.
        const [p, v] = part.trim().split(' ');
        const was = get(row, path(p, i));
        if (was) {
          const left = new Set([...was].filter((x) => !i.ExpressionAttributeValues[v].has(x)));
          const q = path(p, i);
          const parent = get(row, q.slice(0, -1));
          if (left.size) parent[q[q.length - 1]] = left; else delete parent[q[q.length - 1]];
        }
      } else if (verb === 'ADD') {
        const [p, v] = part.trim().split(' ');
        const was = get(row, path(p, i));
        const add = i.ExpressionAttributeValues[v];
        set(path(p, i), typeof add === 'object' && typeof add?.size === 'number' ? new Set([...(was ?? []), ...add]) : (was ?? 0) + add);
      } else {
        const m = /^([\w#.]+) = (?:if_not_exists\(([\w#.]+), (:\w+)\)|(:\w+))$/.exec(part.trim());
        if (!m) throw new Error(`fake: update ${part}`);
        set(path(m[1], i), m[4] ? i.ExpressionAttributeValues[m[4]] : get(row, path(m[2], i)) ?? i.ExpressionAttributeValues[m[3]]);
      }
    }
  }
  return row;
}

export const record = (img: Item) => ({ eventName: 'MODIFY', dynamodb: { NewImage: marshall(img, { removeUndefinedValues: true }) } });

/**
 * What the event source does with the fake's stream: each record that
 * passes `filter` runs the job, up to 4 times while it fails (retryAttempts
 * 3), then goes to the failure queue. The job's own writes are further
 * records. Stops at `cap` runs: a job that starts itself never ends.
 */
export async function drive(
  db: FakeDdb, filter: (img: Item) => boolean, run: (rec: any) => Promise<unknown>, cap = 60,
): Promise<{ runs: number; gaveUp: number }> {
  let runs = 0;
  let gaveUp = 0;
  while (db.stream.length) {
    const img = db.stream.shift()!;
    if (!filter(img)) continue;
    for (let attempt = 0; ; attempt++) {
      if (runs >= cap) return { runs, gaveUp };
      runs++;
      try {
        await run(record(img));
        break;
      } catch {
        if (attempt === 3) { gaveUp++; break; }
      }
    }
  }
  return { runs, gaveUp };
}
