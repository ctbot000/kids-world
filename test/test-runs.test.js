// The tests' runs before a push, timed for the admin page's Tests tab
// (server/test-runs.js): each written as it starts and again as it ends, one
// cut off read as stopped, the newest kept, how long a run usually takes and
// each test file's time beside its usual, and the flaky tests across them; the
// admin page's API for them; and scripts/check.mjs timing real runs of
// scripts/test.mjs on commits of a project made for the test, passing, failing
// and flaky, and never in their way.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { adminHandler } from '../server/admin.js';
import { KeeperStore } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';
import { median, TEST_RUNS_DIR, TestRuns, USUAL_OF } from '../server/test-runs.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-test-runs-'));
  dirs.push(dir);
  return dir;
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))));

// A clock moved by hand.
function clock(t = 1_790_000_000_000) {
  const now = () => t;
  now.add = (ms) => (t += ms);
  return now;
}

// test.mjs's summary of a run whose test files took these times.
const summaryOf = (times) => ({
  ms: 1,
  counts: { tests: 10, pass: 10, fail: 0, cancelled: 0, skipped: 0 },
  jobs: Object.entries(times).map(([name, ms]) => ({ name, ms })),
  flaky: [],
  failed: [],
  heldMs: 0,
  atOnce: { jobs: 4, e2e: 2, shards: 4, cores: 8 },
});

test('a run is written as it starts and again as it ends; one whose process is gone, or that has gone on longer than any run takes, reads as stopped', async () => {
  const dir = await tempDir();
  const now = clock();
  const alive = new Set([111]);
  const runs = new TestRuns({ dir, now, alive: (pid) => alive.has(pid) });
  const run = await runs.start({ commit: 'a'.repeat(40), subject: 'Add a thing', hook: true, full: false, pid: 111 });
  assert.equal(run.id, `${now()}-111`);
  assert.deepEqual(await readdir(join(dir, TEST_RUNS_DIR)), [`${run.id}.json`]);
  assert.equal((await runs.list())[0].status, 'running');
  now.add(90_000);
  await runs.end(run, { ok: true, copyMs: 800, testsMs: 89_000, summary: summaryOf({ 'test/a.test.js': 3000, 'test/e2e.test.js 1/4': 80_000 }) });
  const [listed] = await runs.list();
  assert.equal(listed.status, 'passed', 'read again once it ended, though it was read while it ran');
  assert.equal(listed.ms, 90_000);
  const whole = await runs.run(run.id);
  assert.deepEqual(
    whole.jobs.map((j) => j.name),
    ['test/a.test.js', 'test/e2e.test.js 1/4'],
  );
  assert.equal(whole.copyMs, 800);
  assert.equal(whole.counts.pass, 10);
  assert.deepEqual(await readdir(join(dir, TEST_RUNS_DIR)), [`${run.id}.json`], 'nothing half written left beside it');

  // Cut off: its process gone (Ctrl+C on a push), or there after longer than
  // any run takes (its id given to another process since).
  const cut = await runs.start({ commit: 'b'.repeat(40), subject: 'Cut off', pid: 222 });
  assert.equal((await runs.run(cut.id)).status, 'stopped');
  now.add(1000);
  const long = await runs.start({ commit: 'c'.repeat(40), subject: 'Long', pid: 111 });
  assert.equal((await runs.run(long.id)).status, 'running');
  now.add(61 * 60_000);
  assert.equal((await runs.run(long.id)).status, 'stopped');
  assert.deepEqual(
    (await runs.list()).map((r) => r.subject),
    ['Long', 'Cut off', 'Add a thing'],
    'newest first',
  );

  // Only a run's own file is read, and never half of one.
  assert.equal(await runs.run('../keeper'), null);
  assert.equal(await runs.run('1-2/../../x'), null);
  await writeFile(join(dir, TEST_RUNS_DIR, '5-5.json'), '{"id":"5-5","startedAt"');
  assert.equal(await runs.run('5-5'), null);
  assert.equal((await runs.list()).length, 3);
});

test('only the newest runs are kept', async () => {
  const dir = await tempDir();
  const now = clock();
  const runs = new TestRuns({ dir, now, kept: 3, alive: () => false });
  for (let k = 0; k < 5; k++) {
    now.add(1000);
    await runs.end(await runs.start({ commit: String(k), subject: `run ${k}` }), { ok: true });
  }
  assert.deepEqual(
    (await runs.list()).map((r) => r.subject),
    ['run 4', 'run 3', 'run 2'],
  );
  assert.equal((await readdir(join(dir, TEST_RUNS_DIR))).length, 3);
});

test('how long a run usually takes, light and full, and each test file’s time in the latest run that passed beside its usual', async () => {
  const dir = await tempDir();
  const now = clock();
  const runs = new TestRuns({ dir, now, alive: () => false });
  const add = async (ms, { ok = true, full = false, times = null } = {}) => {
    now.add(3_600_000);
    const run = await runs.start({ commit: `c${ms}`, subject: `took ${ms}`, full });
    now.add(ms);
    await runs.end(run, { ok, summary: times && summaryOf(times) });
  };
  await add(100_000, { times: { 'test/a.test.js': 10_000, 'test/b.test.js': 2000 } });
  await add(120_000, { times: { 'test/a.test.js': 14_000, 'test/b.test.js': 2000 } });
  await add(500_000, { full: true, times: { 'test/a.test.js': 30_000 } });
  await add(30_000, { ok: false, times: { 'test/a.test.js': 1000 } });
  await add(110_000, { times: { 'test/a.test.js': 12_000, 'test/b.test.js': 2500, 'test/c.test.js': 900 } });
  const s = await runs.summary();
  assert.equal(s.usualOf, USUAL_OF);
  assert.deepEqual(s.usual.light, { runs: 3, median: 110_000, fastest: 100_000, slowest: 120_000 }, 'of the light runs that passed');
  assert.deepEqual(s.usual.full, { runs: 1, median: 500_000, fastest: 500_000, slowest: 500_000 });
  assert.deepEqual(
    s.runs.map((r) => r.status),
    ['passed', 'failed', 'passed', 'passed', 'passed'],
  );
  assert.equal(s.runs[0].subject, 'took 110000');
  assert.equal(s.runs[0].jobs, undefined, 'the list is in brief');
  assert.equal(s.files.run.subject, 'took 110000');
  assert.deepEqual(s.files.files, [
    { name: 'test/a.test.js', ms: 12_000, again: 0, usual: 12_000, runs: 3 },
    { name: 'test/b.test.js', ms: 2500, again: 0, usual: 2000, runs: 3 },
    { name: 'test/c.test.js', ms: 900, again: 0, usual: 900, runs: 1 },
  ]);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 3);
  assert.equal(median([]), null);

  // No runs at all: nothing to show.
  const none = await new TestRuns({ dir: await tempDir() }).summary();
  assert.deepEqual([none.runs, none.usual, none.files], [[], { light: null, full: null }, null]);
});

test('the flaky tests across the runs kept, the latest first: in how many runs each, and what it failed with in the latest, where that was kept', async () => {
  const dir = await tempDir();
  const now = clock();
  const runs = new TestRuns({ dir, now, alive: () => false });
  const add = async (commit, summary) => {
    now.add(600_000);
    await runs.end(await runs.start({ commit, subject: commit }), { ok: true, summary: { ...summaryOf({}), ...summary } });
  };
  // From before what a flaky test failed with was kept: its name and file only.
  await add('old', { flaky: ['the cake (test/e2e.test.js 2/4)', 'the escalator (it rose) (test/e2e.test.js 1/4)'] });
  await add('none', {});
  // Flaky with a mouse and with none: one run, as far as the count goes.
  await add('new', {
    flaky: ['the cake (test/e2e.test.js 3/4)', 'the cake (test/e2e.test.js 3/4 with no mouse)'],
    flakes: [
      { test: 'the cake', job: 'test/e2e.test.js 3/4', error: 'TimeoutError: page: {"button":"🎈 DriveQ"}' },
      { test: 'the cake', job: 'test/e2e.test.js 3/4 with no mouse', error: 'TimeoutError: again' },
    ],
  });
  const s = await runs.summary();
  assert.deepEqual(
    s.flakyTests.map((t) => [t.test, t.runs, t.last.commit, t.last.job, t.last.error]),
    [
      ['the cake', 2, 'new', 'test/e2e.test.js 3/4', 'TimeoutError: page: {"button":"🎈 DriveQ"}'],
      ['the escalator (it rose)', 1, 'old', 'test/e2e.test.js 1/4', null],
    ],
  );
  assert.deepEqual(
    s.runs.map((r) => r.flaky),
    [2, 0, 2],
  );
  assert.deepEqual((await new TestRuns({ dir: await tempDir() }).summary()).flakyTests, []);
});

test('the admin page reads the runs, and one run whole, from the data folder', async () => {
  const dir = await tempDir();
  const store = await new KeeperStore(dir).open();
  const runs = new TestRuns({ dir });
  const run = await runs.start({ commit: 'd'.repeat(40), subject: 'Time the tests', hook: true });
  await runs.end(run, { ok: true, copyMs: 500, testsMs: 1500, summary: summaryOf({ 'test/a.test.js': 1200 }) });
  const web = createGameServer({ log: () => {}, admin: adminHandler({ store }) });
  after(() => web.shutdown());
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${web.address().port}/admin/api/tests`;
  const s = await (await fetch(base)).json();
  assert.equal(s.dir, join(dir, TEST_RUNS_DIR));
  assert.deepEqual(
    s.runs.map((r) => [r.subject, r.status, r.hook]),
    [['Time the tests', 'passed', true]],
  );
  assert.deepEqual(
    s.files.files.map((f) => f.name),
    ['test/a.test.js'],
  );
  assert.equal((await (await fetch(`${base}/${run.id}`)).json()).testsMs, 1500);
  assert.equal((await fetch(`${base}/1-1`)).status, 404);
  assert.equal((await fetch(`${base}/..%2Fkeeper`)).status, 404);
  assert.equal((await fetch(base, { method: 'POST', headers: { 'X-Kids-World-Admin': '1' } })).status, 405);
  assert.equal((await fetch(`http://127.0.0.1:${web.address().port}/admin/tests.js`)).status, 200, 'the tab’s own script');
});

// The environment without git's hook variables or any of the tests' knobs.
function cleanEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(GIT_|CHECK_|TEST_|E2E_|KIDS_WORLD_)/.test(key) && key !== 'NODE_TEST_CONTEXT'));
}
const git = (cwd, ...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', env: { ...cleanEnv(), GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' } }).trim();

// A project of its own with this test.mjs, an end-to-end test file (as every
// project test.mjs runs has) and one more, committed; uses: a package one more
// imports, which the project's own node_modules has; files: more, by path.
async function project({ fail = false, uses = '', flaky = false, files = {} } = {}) {
  const dir = await tempDir();
  const repo = join(dir, 'repo');
  await mkdir(join(repo, 'scripts'), { recursive: true });
  await mkdir(join(repo, 'test'));
  await copyFile(join(ROOT, 'scripts/test.mjs'), join(repo, 'scripts/test.mjs'));
  const file = (name, body) => `import assert from 'node:assert/strict';\nimport { test } from 'node:test';\ntest('${name}', () => ${body});\n`;
  await writeFile(join(repo, 'test/e2e.test.js'), file('end to end', '{}'));
  await writeFile(join(repo, 'test/sums.test.js'), file('sums', fail ? 'assert.equal(1 + 1, 3)' : 'assert.equal(1 + 1, 2)'));
  // Fails the first time, in the copy of the commit it runs in, and passes when run again there.
  if (flaky) await writeFile(join(repo, 'test/flaky.test.js'), `import { existsSync, writeFileSync } from 'node:fs';\n${file('fails the first time', "{\n  if (existsSync('.flaked')) return;\n  writeFileSync('.flaked', '');\n  assert.equal('🎈 Drive', '🎂 Sing');\n}")}`);
  for (const [path, text] of Object.entries(files)) await writeFile(join(repo, path), text);
  if (uses) {
    await writeFile(join(repo, 'test/uses.test.js'), `import two from '${uses}';\n${file('uses', 'assert.equal(two, 2)')}`);
    await writeFile(join(repo, '.gitignore'), 'node_modules/\n');
    const pkg = join(repo, 'node_modules', uses);
    await mkdir(pkg, { recursive: true });
    await writeFile(join(pkg, 'package.json'), JSON.stringify({ name: uses, type: 'module', exports: './index.js' }));
    await writeFile(join(pkg, 'index.js'), 'export default 2;\n');
    // (What npm leaves in every node_modules it installs.)
    await writeFile(join(repo, 'node_modules/.package-lock.json'), '{}');
  }
  git(dir, 'init', '--quiet', '-b', 'main', repo);
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'Add the sums');
  return { dir, repo, data: join(dir, 'data') };
}

// check.mjs, of this checkout, on a commit of that project, two at a time and
// the end-to-end tests in two shares.
const check = (repo, data, env = {}, args = []) =>
  spawnSync(process.execPath, [join(ROOT, 'scripts/check.mjs'), ...args], { cwd: repo, encoding: 'utf8', env: { ...cleanEnv(), KIDS_WORLD_DATA: data, TEST_JOBS: '2', E2E_JOBS: '1', E2E_SHARDS: '2', ...env } });

test('check.mjs times a run from the pre-push hook: in all, copying the commit out, the tests, and each test file; a push of only Markdown is not timed, and one that cannot be written down still runs', async () => {
  const { dir, repo, data } = await project();
  const passed = check(repo, data, { CHECK_HOOK: '1' });
  assert.equal(passed.status, 0, passed.stdout + passed.stderr);
  const [run] = await new TestRuns({ dir: data }).list();
  assert.equal(run.status, 'passed');
  assert.equal(run.commit, git(repo, 'rev-parse', 'HEAD'));
  assert.equal(run.subject, 'Add the sums');
  assert.equal(run.hook, true);
  assert.equal(run.full, false);
  assert.ok(run.copyMs >= 0 && run.testsMs > 0 && run.ms >= run.copyMs + run.testsMs, JSON.stringify(run));
  assert.deepEqual(run.counts, { tests: 3, pass: 3, fail: 0, cancelled: 0, skipped: 0 });
  assert.deepEqual(run.jobs.map((j) => j.name).sort(), ['test/e2e.test.js 1/2', 'test/e2e.test.js 2/2', 'test/sums.test.js']);
  assert.ok(
    run.jobs.every((j) => j.ms > 0 && j.ok !== false && !j.again),
    JSON.stringify(run.jobs),
  );
  assert.deepEqual(run.atOnce, { jobs: 2, e2e: 1, shards: 2, cores: availableParallelism() });
  assert.equal(run.node, process.version);
  assert.ok(Number.isFinite(run.load));

  // Only Markdown since what was pushed: no tests, and no run.
  await writeFile(join(repo, 'README.md'), '# Sums\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'Say what it is');
  const docs = check(repo, data, { CHECK_HOOK: '1' }, ['HEAD', git(repo, 'rev-parse', 'HEAD~1')]);
  assert.equal(docs.status, 0);
  assert.match(docs.stdout, /changes only Markdown/);
  assert.equal((await new TestRuns({ dir: data }).list()).length, 1);

  // A data folder that is a file: the run is not timed, and passes all the same.
  const blocked = join(dir, 'blocked');
  await writeFile(blocked, 'not a folder');
  const anyway = check(repo, blocked);
  assert.equal(anyway.status, 0, anyway.stdout + anyway.stderr);
  assert.match(anyway.stdout, /passes/);
});

// From a worktree with no install of its own the packages are the main
// checkout's, though a run of test.mjs there keeps its timings in a node_modules
// of the worktree's, with nothing else in it.
test('check.mjs, pushed from a worktree with no install of its own, tests with the main checkout’s packages, even where test.mjs has kept its timings', async () => {
  const { repo, data } = await project({ uses: 'two' });
  const tree = join(repo, '.worktrees/one');
  git(repo, 'worktree', 'add', '--quiet', tree);
  await mkdir(join(tree, 'node_modules/.cache/kids-world'), { recursive: true });
  await writeFile(join(tree, 'node_modules/.cache/kids-world/test-times.json'), '{}');
  const run = check(tree, data);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /passes/);
});

test('check.mjs times a failing run by hand, with the test file that failed and the time it took run again', async () => {
  const { repo, data } = await project({ fail: true });
  const failed = check(repo, data);
  assert.equal(failed.status, 1, failed.stdout + failed.stderr);
  const [run] = await new TestRuns({ dir: data }).list();
  assert.equal(run.status, 'failed');
  assert.equal(run.hook, false, 'by hand');
  assert.deepEqual(run.failed, ['test/sums.test.js']);
  assert.equal(run.counts.fail, 1);
  const sums = run.jobs.find((j) => j.name === 'test/sums.test.js');
  assert.equal(sums.ok, false);
  assert.ok(sums.again > 0, 'its failed test was run again');
  assert.ok(run.jobs.filter((j) => j.name.startsWith('test/e2e')).every((j) => j.ok !== false));
});

test('check.mjs keeps a flaky test, one that failed and passed when run again, with what it failed with the first time: the error and its lines in the project, and the admin page lists it', async () => {
  const { repo, data } = await project({ flaky: true });
  const ran = check(repo, data);
  assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  assert.match(ran.stdout, /Passed only when run again \(flaky\):\n {2}fails the first time \(test\/flaky\.test\.js\)\n {6}AssertionError/);
  const [run] = await new TestRuns({ dir: data }).list();
  assert.equal(run.status, 'passed');
  assert.deepEqual(run.flaky, ['fails the first time (test/flaky.test.js)']);
  assert.deepEqual(
    run.flakes.map((f) => [f.test, f.job]),
    [['fails the first time', 'test/flaky.test.js']],
  );
  const { error } = run.flakes[0];
  assert.match(error, /^AssertionError \[ERR_ASSERTION\]: Expected values to be strictly equal:/);
  assert.match(error, /^\+ '🎈 Drive'\n- '🎂 Sing'$/m);
  assert.match(error, /^\{\n {2}generatedMessage: true,$/m, 'what else the error has, in its braces');
  assert.match(error, /^ {4}at .*\(test\/flaky\.test\.js:\d+:\d+\)$/m, 'its own line in the test, named from the project');
  assert.doesNotMatch(error, /node:internal|file:\/\/|kids-world-check-/, 'none of node’s lines, nor where the commit was copied to');
  const { flakyTests } = await new TestRuns({ dir: data }).summary();
  assert.deepEqual(
    flakyTests.map((t) => [t.test, t.runs, t.last.job, t.last.error]),
    [['fails the first time', 1, 'test/flaky.test.js', error]],
  );
});

// How many times a test has run, in the copy of the commit its run is in.
const RUNS = `import { appendFileSync, readFileSync } from 'node:fs';
const runs = (name) => {
  appendFileSync('.runs', name + '\\n');
  return readFileSync('.runs', 'utf8').split('\\n').filter((line) => line === name).length;
};
`;

test('check.mjs runs only the failed tests again: one that fails again shows what it failed with both times, one that passes then is kept as flaky though its file failed, and a file that failed as a whole runs again whole', async () => {
  const { repo, data } = await project({
    files: {
      // As on 56fff76's push: one test failed, and when run again passed, but another of its file failed.
      'test/again.test.js': `import assert from 'node:assert/strict';\nimport { test } from 'node:test';\n${RUNS}
test('passes', () => runs('passes'));
test('fails the first time', () => {
  if (runs('flaky') === 1) assert.equal('🎈 Drive', '🎂 Sing');
});
test('fails every time', () => assert.equal(\`run \${runs('broken')}\`, 'never'));
`,
      // Fails as a whole, outside its tests, the first time.
      'test/whole.test.js': `import { after, test } from 'node:test';\n${RUNS}
test('tidies up', () => {});
after(() => {
  if (runs('after') === 1) throw new Error('🧹 the tidying up failed');
});
`,
    },
  });
  const ran = check(repo, data);
  assert.equal(ran.status, 1, ran.stdout + ran.stderr);
  const out = ran.stdout;
  assert.match(out, /^↻ test\/again\.test\.js: failed after \d+ s \(exit 1\), running its 2 failed tests again:\n {2}✖ fails the first time\n {2}✖ fails every time$/m);
  assert.match(out, /^↻ test\/whole\.test\.js: failed after \d+ s \(exit 1\), running it again:\n {2}✖ test\/whole\.test\.js$/m);
  assert.match(out, /^✔ test\/whole\.test\.js: 1 tests, \d+ s, passing on run 2$/m);

  // The failed file: what it failed with when run again, and before.
  const failure = out.slice(out.indexOf('\n✖ test/again.test.js'), out.indexOf('Passed only when run again'));
  assert.match(failure, /^✖ test\/again\.test\.js: failed after \d+ s \(exit 1\), on run 2$/m);
  assert.match(failure, /^ {2}'run 2' !== 'never'$/m, 'what it failed with this time');
  assert.match(failure, /^✔ fails the first time \(/m);
  assert.doesNotMatch(failure, /✔ passes \(/, 'the test that passed was not run again');
  assert.match(failure, /^Run 1 of test\/again\.test\.js had failed after \d+ s \(exit 1\):\n {2}✖ fails the first time\n {6}AssertionError/m);
  assert.match(failure, /^ {2}✖ fails every time\n {6}AssertionError \[ERR_ASSERTION\]: Expected values to be strictly equal:\n {6}\n {6}'run 1' !== 'never'$/m, 'and what it failed with the first time');

  // The tests that passed when run again are flaky, the one in the file that failed too.
  assert.match(out, /^Passed only when run again \(flaky\):$/m);
  assert.match(out, /^ {2}fails the first time \(test\/again\.test\.js\)\n {6}AssertionError/m);
  assert.match(out, /^ {2}test\/whole\.test\.js \(test\/whole\.test\.js\)\n {6}Error: 🧹 the tidying up failed$/m);
  assert.match(out, /^✖ 6 of 7 tests passed, 1 failed, in \d+ s: test\/again\.test\.js$/m);

  const [run] = await new TestRuns({ dir: data }).list();
  assert.equal(run.status, 'failed');
  assert.deepEqual(run.failed, ['test/again.test.js']);
  assert.deepEqual(run.counts, { tests: 7, pass: 6, fail: 1, cancelled: 0, skipped: 0 });
  assert.deepEqual(run.flaky.toSorted(), ['fails the first time (test/again.test.js)', 'test/whole.test.js (test/whole.test.js)']);
  const flakes = Object.fromEntries(run.flakes.map((f) => [f.test, f]));
  assert.equal(flakes['fails the first time'].job, 'test/again.test.js');
  assert.match(flakes['fails the first time'].error, /^\+ '🎈 Drive'\n- '🎂 Sing'$/m);
  assert.match(flakes['test/whole.test.js'].error, /^Error: 🧹 the tidying up failed$/m);
  assert.doesNotMatch(flakes['test/whole.test.js'].error, /kids-world-check-/, 'named from the project');
  const again = run.jobs.find((j) => j.name === 'test/again.test.js');
  assert.ok(again.ok === false && again.again > 0, JSON.stringify(again));
});

test('check.mjs fails a failed test that is not there to run again by its name, rather than pass it for not running', async () => {
  const { repo, data } = await project({
    files: {
      'test/gone.test.js': `import assert from 'node:assert/strict';\nimport { test } from 'node:test';\n${RUNS}
if (runs('file') === 1) test('there only the first time', () => assert.fail('🙈'));
test('always there', () => {});
`,
    },
  });
  const ran = check(repo, data);
  assert.equal(ran.status, 1, ran.stdout + ran.stderr);
  assert.match(ran.stdout, /^↻ test\/gone\.test\.js: failed after \d+ s \(exit 1\), running its failed test again:\n {2}✖ there only the first time$/m);
  assert.match(ran.stdout, /^✖ test\/gone\.test\.js: ran 0 of the 1 tests it was to run again, not “there only the first time”, on run 2$/m);
  assert.doesNotMatch(ran.stdout, /Passed only when run again/);
  const [run] = await new TestRuns({ dir: data }).list();
  assert.deepEqual(run.failed, ['test/gone.test.js']);
  assert.deepEqual(run.counts, { tests: 5, pass: 4, fail: 1, cancelled: 0, skipped: 0 });
  assert.deepEqual(run.flakes, []);
});
