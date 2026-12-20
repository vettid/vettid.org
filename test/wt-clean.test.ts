// scripts/agents/wt-clean against throwaway git repositories and a fake
// `gh` that answers from files: which commits GitHub has, which PRs hold a
// commit, and whether GitHub is failing.
import { execFileSync, spawn, ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const SCRIPT = path.join(__dirname, '..', 'scripts', 'agents', 'wt-clean');
const SLUG_URL = 'https://github.com/test/repo.git';

const FAKE_GH = `#!/usr/bin/env bash
[ "$1" = api ] || exit 1
p=$2
fail() { echo "HTTP 500: boom" >&2; exit 1; }
[ -f "$FAKE_GH/hang" ] && { echo x >> "$FAKE_GH/calls"; exec sleep 30; }
case "$p" in
  repos/*/commits/*/pulls)
    [ -f "$FAKE_GH/fail" ] && fail
    s=\${p%/pulls}; s=\${s##*/}
    [ -f "$FAKE_GH/pulls404-$s" ] && { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
    [ -f "$FAKE_GH/pulls-$s" ] && cat "$FAKE_GH/pulls-$s"
    exit 0 ;;
  repos/*/commits/*)
    [ -f "$FAKE_GH/fail" ] && fail
    s=\${p##*/}
    if grep -qx "$s" "$FAKE_GH/commits" 2>/dev/null; then echo "$s"; exit 0; fi
    echo "gh: No commit found for SHA: $s (HTTP 422)" >&2; exit 1 ;;
  repos/*/pulls/*)
    [ -f "$FAKE_GH/pr-\${p##*/}" ] && { cat "$FAKE_GH/pr-\${p##*/}"; exit 0; }
    exit 1 ;;
esac
exit 1
`;

let base: string;
let root: string;
let upstream: string;
let fake: string;
let env: NodeJS.ProcessEnv;
const children: ChildProcess[] = [];

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();
}

function age(p: string, days: number): void {
  execFileSync('find', [p, '-exec', 'touch', '-h', '-d', `${days} days ago`, '{}', '+'], { env });
}

/** A clone of the upstream, its origin pointed at GitHub. */
function clone(name: string): string {
  const d = path.join(root, name);
  git(base, 'clone', '-q', upstream, d);
  git(d, 'remote', 'set-url', 'origin', SLUG_URL);
  return d;
}

function commit(d: string, file: string): string {
  fs.writeFileSync(path.join(d, file), `${file}\n`);
  git(d, 'add', file);
  git(d, 'commit', '-q', '-m', file);
  return git(d, 'rev-parse', 'HEAD');
}

function onGitHub(sha: string): void {
  fs.appendFileSync(path.join(fake, 'commits'), `${sha}\n`);
}

function prs(sha: string, ...lines: string[]): void {
  fs.writeFileSync(path.join(fake, `pulls-${sha}`), lines.map((l) => `${l}\n`).join(''));
}

function run(...args: string[]): { out: string; verdict: (name: string) => string } {
  const out = execFileSync('bash', [SCRIPT, '--root', root, ...args], { env, encoding: 'utf8' });
  return {
    out,
    verdict: (name: string) => {
      const line = out.split('\n').find((l) => l.includes(`${root}/${name}  (`));
      if (!line) throw new Error(`no line for ${name} in:\n${out}`);
      return line;
    },
  };
}

beforeEach(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-clean-'));
  root = path.join(base, 'wt');
  upstream = path.join(base, 'upstream.git');
  fake = path.join(base, 'fake-gh');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, '.wt-root'), '');
  fs.mkdirSync(fake);
  fs.mkdirSync(path.join(base, 'bin'));
  fs.writeFileSync(path.join(base, 'bin', 'gh'), FAKE_GH, { mode: 0o755 });
  env = {
    PATH: `${path.join(base, 'bin')}:${process.env.PATH}`,
    HOME: base,
    XDG_STATE_HOME: path.join(base, 'state'),
    XDG_CONFIG_HOME: path.join(base, 'config'),
    TMPDIR: base,
    FAKE_GH: fake,
    WT_CLEAN_GH_TIMEOUT: '2',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com',
    GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
  };
  // The upstream: one commit on master.
  const seed = path.join(base, 'seed');
  fs.mkdirSync(seed);
  git(seed, 'init', '-q', '-b', 'master');
  commit(seed, 'README');
  git(base, 'clone', '-q', '--bare', seed, upstream);
});

afterEach(() => {
  for (const c of children) c.kill('SIGKILL');
  children.length = 0;
  fs.rmSync(base, { recursive: true, force: true });
});

test('a clone whose PR is merged goes; one whose PR is open stays', () => {
  const merged = clone('r1-opus');
  const a = commit(merged, 'a');
  onGitHub(a);
  prs(a, '1 closed');
  const open = clone('r2-opus');
  const b = commit(open, 'b');
  onGitHub(b);
  prs(b, '2 open');
  age(root, 3);

  const r = run('--apply');
  expect(r.verdict('r1-opus')).toMatch(/^remove .*PR #1 closed/);
  expect(r.verdict('r2-opus')).toMatch(/^keep .*PR #2 open/);
  expect(fs.existsSync(merged)).toBe(false);
  expect(fs.existsSync(open)).toBe(true);
  expect(fs.readFileSync(path.join(base, 'state', 'wt-clean', 'last'), 'utf8')).toMatch(/removed 1 .*kept 1/);
});

test('without --apply nothing is removed', () => {
  const d = clone('r3-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '3 closed');
  age(root, 3);
  const r = run();
  expect(r.verdict('r3-opus')).toMatch(/^remove/);
  expect(r.out).toMatch(/would remove 1/);
  expect(fs.existsSync(d)).toBe(true);
  expect(fs.existsSync(path.join(base, 'state', 'wt-clean', 'last'))).toBe(false);
});

test('a commit GitHub does not have keeps the clone, whatever its PR', () => {
  const d = clone('r4-opus');
  const a = commit(d, 'a');
  prs(a, '4 closed');
  age(root, 3);
  expect(run('--apply').verdict('r4-opus')).toMatch(/^keep .*is not on GitHub/);
  expect(fs.existsSync(d)).toBe(true);
});

test('a local branch other than HEAD is checked too', () => {
  const d = clone('r5-opus');
  git(d, 'checkout', '-q', '-b', 'side');
  commit(d, 'side');
  git(d, 'checkout', '-q', 'master');
  age(root, 3);
  expect(run('--apply').verdict('r5-opus')).toMatch(/^keep .*is not on GitHub/);
});

test('GitHub failing keeps everything it would have to ask about', () => {
  const d = clone('r6-opus');
  commit(d, 'a');
  fs.writeFileSync(path.join(fake, 'fail'), '');
  age(root, 3);
  expect(run('--apply').verdict('r6-opus')).toMatch(/^keep .*GitHub did not answer for [0-9a-f]{9}/);
  expect(fs.existsSync(d)).toBe(true);
});

test('GitHub failing keeps an idle scratch folder with a local commit', () => {
  const s = path.join(root, 'r15-opus-scratch');
  fs.mkdirSync(s);
  git(base, 'clone', '-q', upstream, path.join(s, 'mut'));
  git(path.join(s, 'mut'), 'remote', 'set-url', 'origin', SLUG_URL);
  commit(path.join(s, 'mut'), 'local');
  fs.writeFileSync(path.join(fake, 'fail'), '');
  age(root, 10);
  expect(run('--apply').verdict('r15-opus-scratch')).toMatch(/^keep .*GitHub did not answer/);
  expect(fs.existsSync(s)).toBe(true);
});

test('uncommitted changes keep a work clone but not a review clone', () => {
  for (const name of ['work1', 'r7-fable']) {
    const d = clone(name);
    const a = commit(d, 'a');
    onGitHub(a);
    prs(a, '7 closed');
    fs.writeFileSync(path.join(d, 'probe_test.go'), 'x\n');
  }
  fs.writeFileSync(path.join(root, 'work1', '.wt-owner'), 'kind=work\n');
  age(root, 3);
  const r = run('--apply');
  expect(r.verdict('work1')).toMatch(/^keep .*uncommitted changes/);
  expect(r.verdict('r7-fable')).toMatch(/^remove/);
});

test('a stash keeps a clone', () => {
  const d = clone('r8-opus');
  fs.writeFileSync(path.join(d, 'README'), 'changed\n');
  git(d, 'stash', '-q');
  age(root, 3);
  expect(run('--apply').verdict('r8-opus')).toMatch(/^keep .*has a stash/);
});

test('recent changes, .wt-keep and a running process keep a folder', () => {
  const recent = clone('r9-opus');
  const kept = clone('r10-opus');
  const busy = clone('r11-opus');
  for (const d of [kept, busy]) age(d, 3);
  fs.writeFileSync(path.join(kept, '.wt-keep'), '');
  age(path.join(kept, '.wt-keep'), 3);
  const sleeper = spawn('sleep', ['60'], { cwd: busy, stdio: 'ignore' });
  children.push(sleeper);
  const r = run('--apply');
  expect(r.verdict('r9-opus')).toMatch(/^keep .*changed in the last 24 h/);
  expect(r.verdict('r10-opus')).toMatch(/^keep .*\.wt-keep/);
  expect(r.verdict('r11-opus')).toMatch(/^keep .*a process runs in it/);
  expect(fs.existsSync(recent) && fs.existsSync(kept) && fs.existsSync(busy)).toBe(true);
});

test('a clone on master with no PR goes; one off master with no PR waits for the scratch age', () => {
  clone('s37-deploy-work');
  const side = clone('side-work');
  const a = commit(side, 'a');
  onGitHub(a);
  age(root, 3);
  let r = run('--apply');
  expect(r.verdict('s37-deploy-work')).toMatch(/^remove .*on the default branch/);
  expect(r.verdict('side-work')).toMatch(/^keep .*no PR for HEAD/);
  age(root, 10);
  r = run('--apply');
  expect(r.verdict('side-work')).toMatch(/^remove .*idle 7\+ days/);
});

test('the PR named in .wt-owner decides when no PR holds HEAD', () => {
  const d = clone('named');
  const a = commit(d, 'a');
  onGitHub(a);
  fs.writeFileSync(path.join(d, '.wt-owner'), 'kind=work\npr=test/repo#12\n');
  fs.writeFileSync(path.join(fake, 'pr-12'), 'open\n');
  age(root, 3);
  expect(run('--apply').verdict('named')).toMatch(/^keep .*PR test\/repo#12 open/);
  fs.writeFileSync(path.join(fake, 'pr-12'), 'closed\n');
  expect(run('--apply').verdict('named')).toMatch(/^remove .*PR test\/repo#12 closed/);
});

test('a linked worktree is removed through git and its branch deleted', () => {
  const main = path.join(base, 'main');
  git(base, 'clone', '-q', upstream, main);
  git(main, 'remote', 'set-url', 'origin', SLUG_URL);
  const wt = path.join(root, 'feature');
  git(main, 'worktree', 'add', '-q', '-b', 'feature', wt);
  const a = commit(wt, 'f');
  onGitHub(a);
  prs(a, '9 closed');
  age(root, 3);
  expect(run('--apply').verdict('feature')).toMatch(/^remove/);
  expect(fs.existsSync(wt)).toBe(false);
  expect(git(main, 'worktree', 'list')).not.toContain(wt);
  expect(git(main, 'branch', '--list', 'feature')).toBe('');
});

test('a main checkout with linked worktrees elsewhere is kept', () => {
  const main = clone('main-work');
  git(main, 'worktree', 'add', '-q', '-b', 'x', path.join(base, 'elsewhere'));
  age(root, 3);
  expect(run('--apply').verdict('main-work')).toMatch(/^keep .*has 1 linked worktrees/);
});

test('a clone whose linked worktree is in the root goes after it, on the next run', () => {
  const main = clone('r16-opus');
  const a = commit(main, 'a');
  onGitHub(a);
  prs(a, '16 closed');
  const linked = path.join(root, 'r16-opus-scratch', 'mut');
  fs.mkdirSync(path.dirname(linked));
  git(main, 'worktree', 'add', '-q', '--detach', linked);
  fs.writeFileSync(path.join(linked, 'mutant.go'), 'x\n');
  age(root, 10);
  let r = run('--apply');
  expect(r.verdict('r16-opus')).toMatch(/^keep .*has 1 linked worktrees/);
  expect(r.verdict('r16-opus-scratch')).toMatch(/^remove/);
  r = run('--apply');
  expect(r.verdict('r16-opus')).toMatch(/^remove .*PR #16 closed/);
});

test('a linked worktree record whose folder is gone does not keep its clone', () => {
  const main = clone('r17-opus');
  const a = commit(main, 'a');
  onGitHub(a);
  prs(a, '17 closed');
  const gone = path.join(base, 'gone-wt');
  git(main, 'worktree', 'add', '-q', '--detach', gone);
  fs.rmSync(gone, { recursive: true, force: true });
  age(root, 3);
  expect(run('--apply').verdict('r17-opus')).toMatch(/^remove/);
});

test('a scratch folder holding a read-only Go module cache is removed whole', () => {
  const s = path.join(root, 'r18-opus-scratch');
  const mod = path.join(s, 'gomod', 'golang.org', 'x', 'crypto@v0.57.0');
  fs.mkdirSync(mod, { recursive: true });
  fs.writeFileSync(path.join(mod, 'a.go'), 'package x\n');
  fs.chmodSync(path.join(mod, 'a.go'), 0o444);
  for (const d of [mod, path.dirname(mod), path.join(s, 'gomod', 'golang.org'), path.join(s, 'gomod')]) fs.chmodSync(d, 0o555);
  age(root, 10);
  try {
    expect(run('--apply').verdict('r18-opus-scratch')).toMatch(/^remove/);
    expect(fs.existsSync(s)).toBe(false);
  } finally {
    if (fs.existsSync(s)) execFileSync('chmod', ['-R', 'u+w', s]);
  }
});

test('scratch: idle 7 days goes, a nested commit GitHub lacks keeps it', () => {
  const s1 = path.join(root, 'r12-opus-scratch');
  fs.mkdirSync(s1);
  fs.writeFileSync(path.join(s1, 'mut.log'), 'x\n');
  fs.writeFileSync(path.join(root, 'brief-12.md'), 'x\n');
  const s2 = path.join(root, 'r13-opus-scratch');
  fs.mkdirSync(s2);
  git(base, 'clone', '-q', upstream, path.join(s2, 'mut'));
  git(path.join(s2, 'mut'), 'remote', 'set-url', 'origin', SLUG_URL);
  commit(path.join(s2, 'mut'), 'local');
  const s3 = path.join(root, 'r14-opus-scratch');
  fs.mkdirSync(s3);
  age(root, 3);
  let r = run('--apply');
  expect(r.verdict('r12-opus-scratch')).toMatch(/^keep .*used in the last 7 days/);
  age(root, 10);
  fs.writeFileSync(path.join(s3, 'new.log'), 'x\n');
  r = run('--apply');
  expect(r.verdict('r12-opus-scratch')).toMatch(/^remove .*idle 7\+ days/);
  expect(r.verdict('brief-12.md')).toMatch(/^keep .*not a work folder: a loose file/);
  expect(r.verdict('r13-opus-scratch')).toMatch(/^keep .*mut: commit .* is not on GitHub: check by hand/);
  expect(r.verdict('r14-opus-scratch')).toMatch(/^keep .*changed in the last 24 h/);
  expect(fs.existsSync(s1)).toBe(false);
  expect(fs.existsSync(s2)).toBe(true);
});

test('a broken symlink goes, a working one stays', () => {
  fs.symlinkSync(path.join(base, 'gone'), path.join(root, 'dead-scratch'));
  fs.symlinkSync(path.join(base, 'gone'), path.join(root, 'data'));
  fs.symlinkSync(base, path.join(root, 'alive'));
  const r = run('--apply');
  expect(r.verdict('dead-scratch')).toMatch(/^remove .*broken symlink/);
  expect(r.verdict('data')).toMatch(/^keep .*not a work folder: a broken symlink/);
  expect(r.verdict('alive')).toMatch(/^keep .*symlink/);
  expect(fs.existsSync(path.join(root, 'alive'))).toBe(true);
});

test('the home folder and relative roots are refused', () => {
  const out = execFileSync('bash', [SCRIPT, '--root', base, '--root', 'wt'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  expect(out).toMatch(/would remove 0 .*kept 0/);
});

function scratchWithClone(name: string, sub: string): string {
  const s = path.join(root, name);
  const n = path.join(s, sub);
  fs.mkdirSync(path.dirname(n), { recursive: true });
  git(base, 'clone', '-q', upstream, n);
  git(n, 'remote', 'set-url', 'origin', SLUG_URL);
  return n;
}

test('scratch: a stash in a nested checkout keeps the folder', () => {
  const n = scratchWithClone('s1-scratch', 'mut');
  fs.writeFileSync(path.join(n, 'README'), 'changed\n');
  git(n, 'stash', '-q');
  age(root, 10);
  expect(run('--apply').verdict('s1-scratch')).toMatch(/^keep .*mut: has a stash: check by hand/);
});

test('scratch: a checkout six levels down is checked', () => {
  const n = scratchWithClone('s2-scratch', 'a/b/c/d/e/repo');
  commit(n, 'deep');
  age(root, 10);
  expect(run('--apply').verdict('s2-scratch')).toMatch(/^keep .*repo: commit .* is not on GitHub/);
});

test('scratch: a bare repository with a local-only commit keeps the folder', () => {
  const n = scratchWithClone('s3-scratch', 'work');
  const a = commit(n, 'x');
  const bare = path.join(root, 's3-scratch', 'x.git');
  git(base, 'clone', '-q', '--bare', n, bare);
  git(bare, 'remote', 'set-url', 'origin', SLUG_URL);
  onGitHub(a);
  fs.rmSync(n, { recursive: true, force: true });
  git(bare, 'update-ref', 'refs/heads/only-here', git(bare, 'commit-tree', '-p', a, '-m', 'z', `${a}^{tree}`));
  age(root, 10);
  expect(run('--apply').verdict('s3-scratch')).toMatch(/^keep .*x\.git: commit .* is not on GitHub/);
});

test('scratch: a repository with a linked worktree outside the folder is kept', () => {
  const n = scratchWithClone('s4-scratch', 'main');
  git(n, 'worktree', 'add', '-q', '--detach', path.join(base, 'outside'));
  age(root, 10);
  expect(run('--apply').verdict('s4-scratch')).toMatch(/^keep .*main has a linked worktree outside/);
});

test('scratch: a linked worktree\'s detached commit is checked through its main repository', () => {
  const n = scratchWithClone('s5-scratch', 'main');
  const wt = path.join(root, 's5-scratch', 'wt');
  git(n, 'worktree', 'add', '-q', '--detach', wt);
  commit(wt, 'detached');
  age(root, 10);
  expect(run('--apply').verdict('s5-scratch')).toMatch(/^keep .*commit .* is not on GitHub/);
});

test('a commit reachable only from a local tag keeps the clone', () => {
  const d = clone('t1-opus');
  git(d, 'checkout', '-q', '--detach');
  commit(d, 'tagged');
  git(d, 'tag', 'v-local');
  git(d, 'checkout', '-q', 'master');
  age(root, 3);
  expect(run('--apply').verdict('t1-opus')).toMatch(/^keep .*is not on GitHub/);
});

test('a tracking ref of a remote that is not GitHub does not count as on GitHub', () => {
  const h1 = clone('h1-opus');
  const a = commit(h1, 'feat');
  const h2 = clone('h2-opus');
  git(h2, 'remote', 'add', 'peer', h1);
  git(h2, 'fetch', '-q', 'peer');
  git(h2, 'checkout', '-q', '--detach', a);
  prs(a, '20 closed');
  age(root, 3);
  expect(run('--apply').verdict('h2-opus')).toMatch(/^keep .*is not on GitHub/);
});

test('ignored work files keep a work clone, not a review clone', () => {
  for (const name of ['w2-work', 'r21-opus']) {
    const d = clone(name);
    fs.writeFileSync(path.join(d, '.gitignore'), 'local/\n');
    git(d, 'add', '.gitignore');
    git(d, 'commit', '-q', '-m', 'ignore local');
    const a = git(d, 'rev-parse', 'HEAD');
    onGitHub(a);
    prs(a, '21 closed');
    fs.mkdirSync(path.join(d, 'local'));
    fs.writeFileSync(path.join(d, 'local', 'OWNER-NOTES.md'), 'notes\n');
  }
  age(root, 3);
  const r = run('--apply');
  expect(r.verdict('w2-work')).toMatch(/^keep .*ignored work file local/);
  expect(r.verdict('r21-opus')).toMatch(/^remove/);
});

test('a name with -opus- in the middle is not a review clone', () => {
  const d = clone('foo-opus-port-work');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '22 closed');
  fs.writeFileSync(path.join(d, 'wip.txt'), 'x\n');
  age(root, 3);
  expect(run('--apply').verdict('foo-opus-port-work')).toMatch(/^keep .*uncommitted changes/);
});

test('names with a newline are kept, run nothing and do not stop the run', () => {
  fs.mkdirSync(path.join(root, 'nl\nx'));
  fs.mkdirSync(path.join(root, 'z\nn_rm[$(touch PWNED)]'));
  fs.mkdirSync(path.join(root, 'zz-after-scratch'));
  age(root, 10);
  const out = execFileSync('bash', [SCRIPT, '--root', root], { env, encoding: 'utf8', cwd: base });
  expect(out).toMatch(/keep .*odd name: check by hand/);
  expect(out).toMatch(/remove .*zz-after-scratch/);
  expect(out).toMatch(/would remove 1 .*kept 2/);
  expect(fs.existsSync(path.join(base, 'PWNED'))).toBe(false);
});

test('a hanging GitHub is given up on: the run ends and keeps what it could not check', () => {
  for (const n of ['g1-opus', 'g2-opus', 'g3-opus', 'g4-opus', 'g5-opus']) commit(clone(n), n);
  fs.writeFileSync(path.join(fake, 'hang'), '');
  age(root, 3);
  const t0 = Date.now();
  const r = run('--apply');
  expect(Date.now() - t0).toBeLessThan(25000);
  for (const n of ['g1-opus', 'g5-opus']) expect(r.verdict(n)).toMatch(/^keep .*GitHub did not answer/);
  expect(fs.readFileSync(path.join(fake, 'calls'), 'utf8').split('\n').filter(Boolean).length).toBe(3);
}, 60000);

test('a root without .wt-root, or inside a git checkout, is refused', () => {
  const d = clone('x-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '23 closed');
  age(root, 3);
  fs.rmSync(path.join(root, '.wt-root'));
  expect(run('--apply').out).toMatch(/would remove 0|removed 0/);
  expect(fs.existsSync(d)).toBe(true);
  const inRepo = path.join(d, 'sub');
  fs.mkdirSync(path.join(inRepo, 'old-scratch'), { recursive: true });
  fs.writeFileSync(path.join(inRepo, '.wt-root'), '');
  age(inRepo, 10);
  const out = execFileSync('bash', [SCRIPT, '--root', inRepo, '--apply'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  expect(out).toMatch(/removed 0 .*kept 0/);
  expect(fs.existsSync(path.join(inRepo, 'old-scratch'))).toBe(true);
});

test('a second run waits for the first', () => {
  const lock = path.join(base, 'state', 'wt-clean', 'lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  const holder = spawn('flock', [lock, 'sleep', '30'], { stdio: 'ignore' });
  children.push(holder);
  execFileSync('sleep', ['0.5']);
  expect(() => execFileSync('bash', [SCRIPT, '--root', root], { env, stdio: 'pipe' })).toThrow(/another run is going/);
});

test('a detached commit of a linked worktree whose folder is gone keeps the main clone', () => {
  const main = clone('r24-opus');
  const a = commit(main, 'a');
  onGitHub(a);
  prs(a, '24 closed');
  const gone = path.join(base, 'gone-wt2');
  git(main, 'worktree', 'add', '-q', '--detach', gone);
  commit(gone, 'only-in-worktree');
  fs.rmSync(gone, { recursive: true, force: true });
  age(root, 3);
  expect(run('--apply').verdict('r24-opus')).toMatch(/^keep .*is not on GitHub/);
});

test('a clone other clones borrow objects from stays until they go', () => {
  const lender = clone('r30-fable');
  const a = commit(lender, 'a');
  onGitHub(a);
  prs(a, '30 closed');
  const borrower = path.join(root, 'r31-fable');
  git(base, 'clone', '-q', '--reference', lender, upstream, borrower);
  git(borrower, 'remote', 'set-url', 'origin', SLUG_URL);
  const b = commit(borrower, 'b');
  prs(b, '31 open');
  age(root, 3);
  const r = run('--apply');
  expect(r.verdict('r30-fable')).toMatch(/^keep .*objects borrowed by .*r31-fable/);
  expect(fs.existsSync(lender)).toBe(true);
});

test('without timeout(1) the watchdog stops a hanging gh', () => {
  for (const n of ['w1-opus', 'w2-opus', 'w3-opus', 'w4-opus']) commit(clone(n), n);
  fs.writeFileSync(path.join(fake, 'hang'), '');
  age(root, 3);
  env.WT_CLEAN_WATCHDOG = '1';
  const t0 = Date.now();
  const r = run('--apply');
  expect(Date.now() - t0).toBeLessThan(30000);
  expect(r.verdict('w4-opus')).toMatch(/^keep .*GitHub did not answer/);
  expect(fs.readFileSync(path.join(fake, 'calls'), 'utf8').split('\n').filter(Boolean).length).toBe(3);
}, 60000);

test('many tags on GitHub branches do not hit the ref cap', () => {
  const d = clone('r32-opus');
  for (let i = 0; i < 60; i++) git(d, 'tag', `v0.0.${i}`, 'origin/master');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '32 closed');
  age(root, 3);
  expect(run('--apply').verdict('r32-opus')).toMatch(/^remove .*PR #32 closed/);
});

test('a checkout with a newline in its path inside a scratch folder keeps it', () => {
  const s = path.join(root, 's6-scratch');
  const n = path.join(s, 'x\nb', 'repo');
  fs.mkdirSync(path.dirname(n), { recursive: true });
  git(base, 'clone', '-q', upstream, n);
  age(root, 10);
  expect(run('--apply').verdict('s6-scratch')).toMatch(/^keep .*odd name: check by hand/);
});

test('a 404 from one repository does not stop GitHub checks for the rest', () => {
  for (const n of ['e1-opus', 'e2-opus', 'e3-opus', 'e4-opus']) {
    const a = commit(clone(n), n);
    onGitHub(a);
    if (n === 'e4-opus') prs(a, '40 closed');
    else fs.writeFileSync(path.join(fake, `pulls404-${a}`), '');
  }
  age(root, 3);
  const r = run('--apply');
  expect(r.verdict('e1-opus')).toMatch(/^keep .*not found on GitHub \(HTTP 404\)/);
  expect(r.verdict('e4-opus')).toMatch(/^remove .*PR #40 closed/);
});

test('a nested checkout whose name ends in a space is judged as itself', () => {
  const s = path.join(root, 's7-scratch');
  const odd = path.join(s, 'a ');
  fs.mkdirSync(s);
  git(base, 'clone', '-q', upstream, odd);
  git(odd, 'remote', 'set-url', 'origin', SLUG_URL);
  commit(odd, 'local');
  git(base, 'clone', '-q', upstream, path.join(s, 'a'));
  git(path.join(s, 'a'), 'remote', 'set-url', 'origin', SLUG_URL);
  age(root, 10);
  expect(run('--apply').verdict('s7-scratch')).toMatch(/^keep .*is not on GitHub/);
});

test('a borrower under a folder named build in another root keeps the lender', () => {
  const lender = clone('r33-fable');
  const a = commit(lender, 'a');
  onGitHub(a);
  prs(a, '33 closed');
  const root2 = path.join(base, 'wt2');
  fs.mkdirSync(path.join(root2, 'x', 'build'), { recursive: true });
  fs.writeFileSync(path.join(root2, '.wt-root'), '');
  git(base, 'clone', '-q', '--reference', lender, upstream, path.join(root2, 'x', 'build', 'b'));
  age(root, 3);
  const r = run('--root', root2, '--apply');
  expect(r.verdict('r33-fable')).toMatch(/^keep .*objects borrowed by/);
});

test('a flock without -o falls back to the lock folder and still runs', () => {
  fs.writeFileSync(path.join(base, 'bin', 'flock'), '#!/usr/bin/env bash\necho "flock: unknown option -o" >&2\nexit 64\n', { mode: 0o755 });
  const d = clone('r34-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '34 closed');
  age(root, 3);
  expect(run('--apply').verdict('r34-opus')).toMatch(/^remove/);
  expect(fs.existsSync(d)).toBe(false);
  expect(fs.existsSync(path.join(base, 'state', 'wt-clean', 'lock.d'))).toBe(false);
});

test('a main checkout, a plain folder and a loose file are never removed', () => {
  const main = clone('vettid-android');
  const a = commit(main, 'a');
  onGitHub(a);
  prs(a, '50 closed');
  fs.mkdirSync(path.join(root, 'notes'));
  fs.writeFileSync(path.join(root, 'mut.pid'), '1\n');
  age(root, 30);
  const r = run('--apply');
  expect(r.verdict('vettid-android')).toMatch(/^keep .*not a work folder/);
  expect(r.verdict('notes')).toMatch(/^keep .*not a work folder/);
  expect(r.verdict('mut.pid')).toMatch(/^keep .*not a work folder: a loose file/);
  expect(fs.existsSync(main) && fs.existsSync(path.join(root, 'mut.pid'))).toBe(true);
});

test('a folder with .wt-owner is a work folder whatever its name', () => {
  const d = clone('plain');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '51 closed');
  fs.writeFileSync(path.join(d, '.wt-owner'), 'kind=review\n');
  age(root, 3);
  expect(run('--apply').verdict('plain')).toMatch(/^remove .*PR #51 closed/);
});

test('a root holding CLAUDE.md, .mcp.json or .claude is refused', () => {
  const d = clone('r60-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '60 closed');
  age(root, 3);
  for (const marker of ['CLAUDE.md', '.mcp.json', '.claude', 'CLAUDE-local.md']) {
    const m = path.join(root, marker);
    if (marker === '.claude') fs.mkdirSync(m); else fs.writeFileSync(m, 'x\n');
    const out = execFileSync('bash', [SCRIPT, '--root', root, '--apply'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    expect(out).toMatch(/removed 0 .*kept 0 .*1 need a look/);
    expect(fs.existsSync(d)).toBe(true);
    fs.rmSync(m, { recursive: true, force: true });
  }
});

test('a repository GitHub answers 404 for says so', () => {
  const d = clone('r61-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  fs.writeFileSync(path.join(fake, `pulls404-${a}`), '');
  age(root, 3);
  expect(run('--apply').verdict('r61-opus')).toMatch(/^keep .*repository test\/repo not found on GitHub \(HTTP 404\): check by hand/);
});

describe('on Windows (Git Bash)', () => {
  function winRun(): string {
    return execFileSync('bash', [SCRIPT, '--root', root, '--apply'], {
      env: { ...env, WT_CLEAN_OS: 'MINGW64_NT-10.0' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  function done(n: string): string {
    const d = clone(n);
    const a = commit(d, 'a');
    onGitHub(a);
    prs(a, '70 closed');
    return d;
  }

  test('no PowerShell: nothing is removed', () => {
    const d = done('r70-opus');
    age(root, 3);
    // Hide any real powershell.exe: a PATH of the fake bin and the basic tools only.
    const out = execFileSync('bash', [SCRIPT, '--root', root, '--apply'], {
      env: { ...env, WT_CLEAN_OS: 'MINGW64_NT-10.0', PATH: `${path.join(base, 'bin')}:/usr/bin:/bin` },
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    expect(out).toMatch(/keep .*cannot list processes/);
    expect(fs.existsSync(d)).toBe(true);
  });

  test('PowerShell failing: nothing is removed', () => {
    const d = done('r71-opus');
    fs.writeFileSync(path.join(base, 'bin', 'powershell.exe'), '#!/usr/bin/env bash\necho "Get-CimInstance: Access denied" >&2\nexit 1\n', { mode: 0o755 });
    age(root, 3);
    expect(winRun()).toMatch(/keep .*cannot list processes/);
    expect(fs.existsSync(d)).toBe(true);
  });

  // A fake cygpath maps the folder to C:/W<path>, as MSYS2 maps /home to
  // C:/msys64/home; PowerShell then reports native Windows forms of it.
  function nativeForms(...lines: string[]): void {
    fs.writeFileSync(path.join(base, 'bin', 'cygpath'), '#!/usr/bin/env bash\nprintf "C:/msys64/T/%s\\n" "$(basename "${@: -1}")"\n', { mode: 0o755 });
    fs.writeFileSync(path.join(base, 'bin', 'powershell.exe'),
      `#!/usr/bin/env bash\ncat <<'PS'\nC:\\Windows\\explorer.exe\\\r\n${lines.join('\r\n')}\r\nPS\n`, { mode: 0o755 });
  }
  // The native form shares nothing with the MSYS path but the folder's name.
  const win = (d: string) => `C:\\MSYS64\\T\\${path.basename(d)}`.toUpperCase();

  test('native programs are matched through drive letters, quotes, ; & and the \\\\?\\ prefix', () => {
    const ds = ['r72-opus', 'r73-opus', 'r74-opus', 'r75-opus', 'r76-opus'].map(done);
    const idle = done('r77-opus');
    nativeForms(
      `powershell -c Set-Location '${win(ds[0])}'`,
      `cmd /c cd /d ${win(ds[1])}&&make`,
      `java -cp a.jar;${win(ds[2])}\\lib\\b.jar Main`,
      `\\\\?\\${win(ds[3])}\\target\\x.exe\\`,
      `"${win(ds[4])}\\target\\debug\\probe.exe" --x`,
    );
    age(root, 3);
    const out = winRun();
    for (let i = 72; i <= 76; i++) expect(out).toMatch(new RegExp(`keep .*r${i}-opus.*a process runs in it`));
    expect(out).toMatch(/remove .*r77-opus/);
    expect(ds.every((d) => fs.existsSync(d))).toBe(true);
    expect(fs.existsSync(idle)).toBe(false);
  });

  test('a folder Windows will not rename is kept; a dry run says "unless in use"', () => {
    const busy = done('r78-opus');
    const free = done('r79-opus');
    nativeForms();
    // Windows refuses the rename of a folder a process works in.
    fs.writeFileSync(path.join(base, 'bin', 'mv'),
      `#!/usr/bin/env bash\nfor a; do case "$a" in */r78-opus) echo "mv: Permission denied" >&2; exit 1 ;; esac; done\nexec /usr/bin/mv "$@"\n`, { mode: 0o755 });
    age(root, 3);
    const dry = execFileSync('bash', [SCRIPT, '--root', root], {
      env: { ...env, WT_CLEAN_OS: 'MINGW64_NT-10.0' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    expect(dry).toMatch(/remove .*r78-opus.*unless in use/);
    const out = winRun();
    expect(out).toMatch(/keep .*r78-opus.*in use: Windows refused to rename it/);
    expect(out).toMatch(/remove .*r79-opus/);
    expect(out).toMatch(/1 need a look/);
    expect(fs.existsSync(busy)).toBe(true);
    expect(fs.existsSync(free)).toBe(false);
    expect(fs.readdirSync(root).filter((n) => n.startsWith('.wt-removing'))).toEqual([]);
  });

  test('a removal that cannot finish leaves a .wt-removing folder, which the next run removes', () => {
    const d = done('r81-opus');
    nativeForms();
    const locked = path.join(d, 'locked');
    fs.mkdirSync(locked);
    fs.writeFileSync(path.join(locked, 'f'), 'x\n');
    age(root, 3);
    fs.chmodSync(locked, 0o000); // no r or x: wt-clean leaves it (an r-x folder, as Go's module cache, it makes writable)
    try {
      const out = winRun();
      expect(out).toMatch(/keep .*r81-opus .*removing it did not finish \(now \.wt-removing\.r81-opus\.\d+\.0; the next run retries\): check by hand/s);
      expect(fs.existsSync(d)).toBe(false);
    } finally {
      for (const n of fs.readdirSync(root).filter((x) => x.startsWith('.wt-removing'))) fs.chmodSync(path.join(root, n, 'locked'), 0o700);
    }
    // The partial removal touched it: the next try waits until it is idle again.
    expect(winRun()).toMatch(/keep .*\.wt-removing\.r81-opus.*someone works in it/);
    age(root, 3);
    const out2 = winRun();
    expect(out2).toMatch(/remove .*\.wt-removing\.r81-opus.*a removal an earlier run did not finish/);
    expect(fs.readdirSync(root).filter((n) => n.startsWith('.wt-removing'))).toEqual([]);
  });

  test('a stale .wt-removing name is never reused: the new one gets the next number', () => {
    const d = done('r82-opus');
    nativeForms();
    age(root, 3);
    // The shell that execs wt-clean keeps its pid: make the name it would pick first.
    const res = require('node:child_process').spawnSync('bash', ['-c',
      `mkdir "${root}/.wt-removing.r82-opus.$$.0" && touch "${root}/.wt-removing.r82-opus.$$.0/.wt-keep" && echo $$ > "${base}/pid" && exec bash "${SCRIPT}" --root "${root}" --apply`], {
      // No flock re-exec, so wt-clean's $$ is the shell's pid.
      env: { ...env, WT_CLEAN_OS: 'MINGW64_NT-10.0', WT_CLEAN_NO_FLOCK: '1' }, encoding: 'utf8',
    });
    const pid = fs.readFileSync(path.join(base, 'pid'), 'utf8').trim();
    expect(res.stdout).toMatch(/remove .*r82-opus/);
    expect(fs.existsSync(d)).toBe(false);
    expect(fs.existsSync(path.join(root, `.wt-removing.r82-opus.${pid}.0`, '.wt-keep'))).toBe(true);
    expect(res.stdout).toMatch(new RegExp(`keep .*\\.wt-removing\\.r82-opus\\.${pid}\\.0 .*\\.wt-keep`));
  });

  test('a .wt-removing folder in use is kept, and a retried one keeps its name stem', () => {
    const d = done('r86-opus');
    const locked = path.join(d, 'locked');
    fs.mkdirSync(locked);
    fs.writeFileSync(path.join(locked, 'f'), 'x\n');
    nativeForms();
    age(root, 3);
    fs.chmodSync(locked, 0o000); // no r or x: wt-clean leaves it (an r-x folder, as Go's module cache, it makes writable)
    const tombs = () => fs.readdirSync(root).filter((x) => x.startsWith('.wt-removing'));
    try {
      winRun();
      winRun();
      expect(tombs()).toHaveLength(1);
      expect(tombs()[0]).toMatch(/^\.wt-removing\.r86-opus\.\d+\.0$/);
      const t = path.join(root, tombs()[0]);
      nativeForms(`"${win(t)}\\x.exe" --run`);
      fs.writeFileSync(path.join(base, 'bin', 'cygpath'), '#!/usr/bin/env bash\nprintf "C:/msys64/T/%s\\n" "$(basename "${@: -1}")"\n', { mode: 0o755 });
      expect(winRun()).toMatch(/keep .*\.wt-removing\.r86-opus.*a process runs in it/);
      // Someone working in it: a recent change keeps it too.
      nativeForms();
      fs.writeFileSync(path.join(t, 'notes.md'), 'x\n');
      expect(winRun()).toMatch(/keep .*\.wt-removing\.r86-opus.*someone works in it/);
    } finally {
      for (const n of tombs()) fs.chmodSync(path.join(root, n, 'locked'), 0o700);
    }
  });

  test('a worktree git will not move is kept with that reason', () => {
    const main = path.join(base, 'main');
    git(base, 'clone', '-q', upstream, main);
    git(main, 'remote', 'set-url', 'origin', SLUG_URL);
    const wt = path.join(root, '87-work');
    git(main, 'worktree', 'add', '-q', '-b', 'f87', wt);
    const a = commit(wt, 'f');
    onGitHub(a);
    prs(a, '87 closed');
    git(main, 'worktree', 'lock', wt);
    nativeForms();
    age(root, 3);
    expect(winRun()).toMatch(/keep .*87-work .*git would not move this worktree/);
    expect(fs.existsSync(wt)).toBe(true);
  });

  test('a linked worktree is moved through git, then removed and its branch deleted', () => {
    const main = path.join(base, 'main');
    git(base, 'clone', '-q', upstream, main);
    git(main, 'remote', 'set-url', 'origin', SLUG_URL);
    const wt = path.join(root, '83-work');
    git(main, 'worktree', 'add', '-q', '-b', 'f83', wt);
    const a = commit(wt, 'f');
    onGitHub(a);
    prs(a, '83 closed');
    nativeForms();
    age(root, 3);
    expect(winRun()).toMatch(/remove .*83-work/);
    expect(fs.readdirSync(root).filter((n) => n.includes('83-work'))).toEqual([]);
    expect(git(main, 'worktree', 'list')).not.toContain('83-work');
    expect(git(main, 'branch', '--list', 'f83')).toBe('');
  });
});

test('a work folder keeps a nested checkout\'s uncommitted changes; a review scratch folder does not', () => {
  for (const name of ['80-work', 'r80-opus-scratch']) {
    const n = scratchWithClone(name, 'vettid-android');
    const a = commit(n, 'a');
    onGitHub(a);
    fs.writeFileSync(path.join(n, 'wip.kt'), 'x\n');
  }
  age(root, 10);
  const r = run('--apply');
  expect(r.verdict('80-work')).toMatch(/^keep .*vettid-android: uncommitted changes/);
  expect(r.verdict('r80-opus-scratch')).toMatch(/^remove/);
});

test('main checkouts in a root are kept with a warning', () => {
  clone('vettid-vault');
  age(root, 3);
  const res = require('node:child_process').spawnSync('bash', [SCRIPT, '--root', root], { env, encoding: 'utf8' });
  expect(res.stdout).toMatch(/keep .*vettid-vault .*not a work folder/);
  expect(res.stderr).toMatch(/warning: 1 main checkouts sit in a work root/);
});

test('a work folder keeps a nested checkout\'s ignored work file; kind=review scratch does not keep changes', () => {
  const n = scratchWithClone('84-work', 'app');
  fs.writeFileSync(path.join(n, '.gitignore'), 'local/\n');
  git(n, 'add', '.gitignore');
  git(n, 'commit', '-q', '-m', 'ignore');
  onGitHub(git(n, 'rev-parse', 'HEAD'));
  fs.mkdirSync(path.join(n, 'local'));
  fs.writeFileSync(path.join(n, 'local', 'notes.md'), 'x\n');
  const m = scratchWithClone('rv85', 'mut');
  onGitHub(commit(m, 'a'));
  fs.writeFileSync(path.join(m, 'mutant.go'), 'x\n');
  fs.writeFileSync(path.join(root, 'rv85', '.wt-owner'), 'kind=review\n');
  age(root, 10);
  const r = run('--apply');
  expect(r.verdict('84-work')).toMatch(/^keep .*app: ignored work file local/);
  expect(r.verdict('rv85')).toMatch(/^remove/);
});

test('a broken symlink named -fable goes', () => {
  fs.symlinkSync(path.join(base, 'gone'), path.join(root, 'x-fable'));
  expect(run('--apply').verdict('x-fable')).toMatch(/^remove .*broken symlink/);
});

test('on Linux a folder named .wt-removing.* is not a tombstone', () => {
  const t = path.join(root, '.wt-removing.mine.1.0');
  fs.mkdirSync(t);
  fs.writeFileSync(path.join(t, 'notes'), 'x\n');
  age(root, 30);
  expect(run('--apply').verdict('.wt-removing.mine.1.0')).toMatch(/^keep .*not a work folder/);
  expect(fs.existsSync(t)).toBe(true);
});

test('on Linux a removal that cannot finish is reported, not counted as removed', () => {
  const d = clone('r88-opus');
  const a = commit(d, 'a');
  onGitHub(a);
  prs(a, '88 closed');
  const locked = path.join(d, 'locked');
  fs.mkdirSync(locked);
  fs.writeFileSync(path.join(locked, 'f'), 'x\n');
  age(root, 3);
  fs.chmodSync(locked, 0o000); // no r or x: wt-clean leaves it (an r-x folder, as Go's module cache, it makes writable)
  try {
    const out = run('--apply').out;
    expect(out).toMatch(/keep .*r88-opus .*PR #88 closed, but removing it did not finish: check by hand/);
    expect(out).not.toMatch(/next run retries/);
    expect(out).toMatch(/removed 0 /);
  } finally {
    fs.chmodSync(locked, 0o700);
  }
});
