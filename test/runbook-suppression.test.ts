/** RUNBOOK "Background jobs", before the first deploy: the suppression of an alarm, run against a stub `aws`. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const doc = readFileSync(join(__dirname, '../docs/RUNBOOK.md'), 'utf8');
const snippet = /```bash\n(V=<vault_id>; A=<alarm_id>[\s\S]*?)```/.exec(doc)![1].replace('<vault_id>', 'v1').replace('<alarm_id>', 'a1');

/** Runs it; `failing`: the aws subcommand that fails; `readBack`: what the get-item prints. Returns the status and the calls. */
const run = (failing: string, readBack = 'True') => {
  // The calls go to a file: the read-back runs in a subshell.
  const stub = `LOG=$(mktemp); aws() { echo -n " $2" >> "$LOG"; case "$2" in ${failing}) return 1;; get-item) echo ${readBack};; esac; }; P=; T=t\n`;
  try {
    const out = execFileSync('bash', ['-c', `${stub}${snippet}\nrc=$?; echo "CALLS:$(cat "$LOG")"; rm -f "$LOG"; exit $rc`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { status: 0, out };
  } catch (e) {
    return { status: (e as { status: number }).status, out: String((e as { stdout: string }).stdout) };
  }
};

test('all goes well: the three calls, in order, status 0', () => {
  const r = run('none');
  expect(r.status).toBe(0);
  expect(r.out).toContain('CALLS: put-item get-item update-item');
});

test.each([['the done record cannot be put', 'put-item', 'True'], ['it does not read back', 'none', 'None'], ['the mark cannot be cleared', 'update-item', 'True']])(
  '%s: nothing after it, and the status is not 0', (_n, failing, readBack) => {
    const r = run(failing, readBack);
    expect(r.status).not.toBe(0);
    const calls = /CALLS:(.*)/.exec(r.out)![1].trim().split(' ');
    expect(calls.at(-1)).toBe(failing === 'none' ? 'get-item' : failing);
  });
