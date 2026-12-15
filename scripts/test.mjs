// npm test: every test file at once, as many at a time as the computer has
// cores for, with the end-to-end tests shared out between a few processes,
// each with a browser and servers of its own (E2E_SHARD in test/e2e.test.js).
// Whatever took longest last time starts first, so nothing long is left to
// run on its own at the end. A file that passes gets a line; one that fails
// gets everything it printed. A file that fails runs again, just its failed
// tests, by their names (node's own --test-rerun-failures keeps no record of
// them under --test-force-exit, so with it everything ran again), or all of
// it if it failed as a whole (a crash, a failed after hook), up to
// TEST_RETRIES times (1), and passes if they do. The tests that passed only
// when run again are named at the end, each with what it failed with first,
// which is all there is to say why a flaky test failed (TEST_SUMMARY's
// flakes keep it for the admin page), even in a file that failed again; and
// one that failed again shows what it failed with each time.
//   npm test -- --touch    also the end-to-end tests with no mouse, as on a touch screen
//   npm test -- <files or node --test flags>    plain node --test, on just those
// E2E_SHARDS (how many processes share the end-to-end tests, for each of mouse
// and touch), TEST_JOBS (how many run at once) and E2E_JOBS (how many of
// those can be end-to-end ones) change how it shares them out. While the
// computer is short of memory, no more start until it eases (memoryShort).
// TEST_SUMMARY names a file to write how it went to, as JSON: the counts, and
// how long each test file and share took (check.mjs times each run with it).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism, freemem } from 'node:os';
import { pathToFileURL } from 'node:url';

const FLAGS = ['--test', '--test-timeout=180000', '--test-force-exit'];
// The most of a failed test's error kept, in characters.
const ERROR_MAX = 3000;
const args = process.argv.slice(2);
const touch = args.includes('--touch');
const rest = args.filter((arg) => arg !== '--touch');

// None of git's hook variables (a test's git init would find the real
// repository through GIT_DIR), and no NODE_TEST_CONTEXT, with which a
// node --test run from inside one takes itself for a child and fails nothing.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_') && key !== 'NODE_TEST_CONTEXT'));

if (rest.length) {
  spawn(process.execPath, [...FLAGS, ...rest], { stdio: 'inherit', env }).on('close', (code) => (process.exitCode = code ?? 1));
} else {
  await runAll();
}

async function runAll() {
  const shards = Number(env.E2E_SHARDS) || 6;
  const files = readdirSync('test')
    .filter((name) => name.endsWith('.test.js') && name !== 'e2e.test.js')
    .sort()
    .map((name) => ({ name: `test/${name}`, file: `test/${name}`, env: {} }));
  const e2e = (label, extra) =>
    Array.from({ length: shards }, (_, k) => ({ name: `test/e2e.test.js ${k + 1}/${shards}${label}`, file: 'test/e2e.test.js', e2e: true, env: { ...extra, E2E_SHARD: `${k}/${shards}` } }));
  const jobs = [...e2e('', {}), ...(touch ? e2e(' with no mouse', { E2E_NO_MOUSE: '1' }) : []), ...files];
  // only: the names of the tests to run again (all of them when null);
  // before: its runs that failed before the last, each with its failed tests
  // and what they failed with; first: what each of those failed with first.
  for (const job of jobs) Object.assign(job, { attempt: 0, only: null, before: [], first: new Map(), counts: null, ms: 0, again: 0 });
  const retries = Number(env.TEST_RETRIES ?? 1);

  // How long each took last time, longest first; the end-to-end ones first the very first time.
  const timesFile = 'node_modules/.cache/kids-world/test-times.json';
  let times = {};
  try {
    times = JSON.parse(readFileSync(timesFile, 'utf8'));
  } catch {}
  const guess = (job) => times[job.name] ?? (job.e2e ? 1e9 : 1e8);
  const waiting = [...jobs].sort((a, b) => guess(b) - guess(a));

  const cores = availableParallelism();
  const most = Number(env.TEST_JOBS) || Math.max(1, cores - 1);
  const mostE2e = Number(env.E2E_JOBS) || Math.max(1, Math.round(cores / 3));
  const color = process.stdout.isTTY ? { FORCE_COLOR: '1' } : {};
  const started = Date.now();
  const running = new Set();
  const failed = [];
  const again = [];
  const flaky = [];
  // The tests that passed only when run again: { test, job, error }, its
  // error the first time it failed.
  const flakes = [];
  const counts = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 };
  console.log(`${jobs.length} test files and shares of the end-to-end tests, up to ${most} at once (${mostE2e} end-to-end)`);

  let held = 0;
  await new Promise((finished) => {
    let waking = null;
    const next = () => {
      while (running.size < most) {
        // Short of memory, nothing more starts until something ends or it eases.
        if (running.size && memoryShort()) {
          if (!waking) held++;
          waking ??= setTimeout(() => ((waking = null), next()), 2000);
          break;
        }
        const e2eRunning = [...running].filter((job) => job.e2e).length;
        const index = waiting.findIndex((job) => !job.e2e || e2eRunning < mostE2e);
        if (index < 0) break;
        const [job] = waiting.splice(index, 1);
        start(job);
      }
      if (!running.size) finished();
    };
    const start = (job) => {
      running.add(job);
      const begun = Date.now();
      const picks = (job.only ?? []).map((name) => `--test-name-pattern=${escape(name)}`);
      const child = spawn(process.execPath, [...FLAGS, '--test-reporter=spec', ...picks, job.file], { env: { ...env, ...color, ...job.env }, stdio: ['ignore', 'pipe', 'pipe'] });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('close', (code) => {
        running.delete(job);
        const took = Date.now() - begun;
        // How long a whole run took, not a rerun of a few of its tests.
        if (!job.attempt) times[job.name] = job.ms = took;
        else job.again += took;
        const plain = output.replace(/\x1b\[[0-9;]*m/g, '');
        const ran = Object.fromEntries(Object.keys(counts).map((what) => [what, Number(plain.match(new RegExp(`^ℹ ${what} (\\d+)$`, 'm'))?.[1] ?? 0)]));
        // A file that failed as a whole (a crash, a failed after hook) is
        // named as the test that failed, in full for a hook: by its own name here.
        const named = (name) => (name.endsWith(`/${job.file}`) ? job.file : name);
        // The tests on lines of their own, as each ended (✖ for failed or cancelled).
        const ended = (mark) => new Set((plain.match(new RegExp(`^${mark} .+(?= \\([\\d.]+ms\\)$)`, 'gm')) ?? []).map((line) => named(line.slice(2))));
        const passedNow = ended('✔');
        const failedNow = ended('✖');
        const names = [...new Set((plain.split('✖ failing tests:')[1]?.match(/^✖ .+(?= \([\d.]+ms\)$)/gm) ?? []).map((line) => named(line.slice(2))))];
        const errors = new Map([...failures(plain)].map(([name, error]) => [named(name), error]));
        // Run again by name, its failed tests count for what they did now in
        // place of what they did before. One that no name picked out has not
        // run, and has not passed (node then has the file itself pass, with
        // no test in it).
        const unfound = job.only?.filter((name) => !passedNow.has(name) && !failedNow.has(name)) ?? [];
        const passes = job.only?.filter((name) => passedNow.has(name)).length;
        job.counts = job.only ? { ...job.counts, pass: job.counts.pass + passes, fail: ran.fail + unfound.length, cancelled: ran.cancelled } : ran;
        const how = unfound.length ? `ran ${job.only.length - unfound.length} of the ${job.only.length} tests it was to run again, not ${unfound.map((name) => `“${name}”`).join(', ')}` : `failed after ${seconds(took)} (exit ${code})`;
        const passed = code === 0 && !unfound.length;
        const last = passed || job.attempt >= retries;
        if (last) for (const what of Object.keys(counts)) counts[what] += job.counts[what];
        // Its tests that failed before and passed now, with what they failed with first.
        const flakyOnes = (passedNow) => {
          for (const [test, error] of job.first) {
            if (!passedNow(test)) continue;
            flaky.push(`${test} (${job.name})`);
            flakes.push({ test, job: job.name, error });
          }
        };
        if (passed) {
          console.log(`✔ ${job.name}: ${job.counts.tests} tests, ${seconds(took)}${job.attempt ? `, passing on run ${job.attempt + 1}` : ''}`);
          flakyOnes(() => true);
        } else if (!last) {
          // All of it again if it failed as a whole, which no test's name picks out.
          const whole = !names.length || unfound.length || names.includes(job.file);
          job.only = whole ? null : names;
          console.log(`↻ ${job.name}: ${how}, running ${whole ? 'it' : names.length > 1 ? `its ${names.length} failed tests` : 'its failed test'} again:${names.map((name) => `\n  ✖ ${name}`).join('')}`);
          job.before.push({ took, code, names, errors });
          for (const name of names) if (!job.first.has(name)) job.first.set(name, errors.get(name) ?? null);
          job.attempt++;
          waiting.unshift(job);
        } else {
          failed.push(job.name);
          console.log(`\n✖ ${job.name}: ${how}${job.attempt ? `, on run ${job.attempt + 1}` : ''}\n${output.trimEnd()}\n`);
          // What it failed with before, which may not be what it failed with now.
          for (const [k, run] of job.before.entries()) console.log(`Run ${k + 1} of ${job.name} had failed after ${seconds(run.took)} (exit ${run.code}):\n${listed(run.names, run.errors)}\n`);
          // Those of its tests that passed now, though it failed, are flaky all the same.
          flakyOnes((test) => passedNow.has(test));
          // A failed test of a share, to run again by itself (and at its own line, which a share does not report).
          if (job.e2e) for (const name of names) again.push(`${job.env.E2E_NO_MOUSE ? 'E2E_NO_MOUSE=1 ' : ''}node --test --test-force-exit --test-name-pattern=${quote(escape(name))} ${job.file}`);
        }
        next();
      });
    };
    next();
  });

  try {
    mkdirSync('node_modules/.cache/kids-world', { recursive: true });
    writeFileSync(`${timesFile}.${process.pid}`, JSON.stringify(times, null, 1));
    renameSync(`${timesFile}.${process.pid}`, timesFile);
  } catch {}
  if (env.TEST_SUMMARY) {
    try {
      const summary = {
        ms: Date.now() - started,
        counts,
        jobs: jobs.map((job) => ({ name: job.name, ms: job.ms, ...(job.again ? { again: job.again } : {}), ...(failed.includes(job.name) ? { ok: false } : {}) })),
        flaky,
        flakes,
        failed,
        heldMs: held * 2000,
        atOnce: { jobs: most, e2e: mostE2e, shards, cores },
      };
      writeFileSync(env.TEST_SUMMARY, JSON.stringify(summary));
    } catch {}
  }
  const took = seconds(Date.now() - started);
  if (flakes.length) console.log(`Passed only when run again (flaky):\n${flakes.map((f) => `  ${f.test} (${f.job})${f.error ? `\n${f.error.replace(/^/gm, '      ')}` : ''}`).join('\n')}`);
  if (held) console.log(`Short of memory, new tests were held back for about ${held * 2} s`);
  const tally = `${counts.pass} of ${counts.tests} tests passed${counts.skipped ? `, ${counts.skipped} skipped` : ''}`;
  if (failed.length) {
    console.log(`✖ ${tally}, ${counts.fail} failed${counts.cancelled ? `, ${counts.cancelled} cancelled` : ''}, in ${took}: ${failed.join(', ')}`);
    if (again.length) console.log(`To run a failed end-to-end test again by itself:\n${again.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`✔ ${tally}, in ${took}`);
  }
}

// Whether starting another test could push the computer into swapping: an
// end-to-end share takes a browser of 1 to 1.5 GB. On macOS, free memory says
// little (the rest is cached or compressed), so it is the kernel's own memory
// pressure, which turns from normal (1) to warning (2) as it starts swapping.
// Elsewhere, Node's free memory is what can be had without swapping.
function memoryShort() {
  if (process.platform !== 'darwin') return freemem() < 1.5 * 2 ** 30;
  try {
    return Number(execFileSync('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { encoding: 'utf8' })) >= 2;
  } catch {
    return false;
  }
}

// What each failed test failed with, from the list of them that ends the spec
// reporter's output, by its name (on its line there, after ✖): its error, and of
// the stack only the lines in the project's own files (not node's, nor the
// packages'), named from the project's folder; at most ERROR_MAX of it.
function failures(plain) {
  const found = new Map();
  const roots = [`${pathToFileURL(process.cwd()).href}/`, `${process.cwd()}/`];
  for (const entry of (plain.split('✖ failing tests:')[1] ?? '').split(/^test at .*$/m)) {
    const lines = entry.split('\n');
    const at = lines.findIndex((line) => /^✖ .+ \([\d.]+ms\)$/.test(line));
    if (at < 0) continue;
    const kept = [];
    for (const line of lines.slice(at + 1)) {
      if (!/^\s+at /.test(line)) kept.push(line);
      else if (!line.includes('node_modules') && roots.some((root) => line.includes(root))) kept.push(roots.reduce((l, root) => l.replaceAll(root, ''), line));
      // The last line of the stack opens what else the error has, in braces.
      else if (line.endsWith(' {')) kept.push('  {');
    }
    while (kept.length && !kept.at(-1).trim()) kept.pop();
    while (kept.length && !kept[0].trim()) kept.shift();
    const indent = Math.min(...kept.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length));
    const error = kept.map((line) => line.slice(indent)).join('\n');
    if (error) found.set(lines[at].slice(2).replace(/ \([\d.]+ms\)$/, ''), error.length > ERROR_MAX ? `${error.slice(0, ERROR_MAX)}…` : error);
  }
  return found;
}

// Failed tests, each with what it failed with under it.
function listed(names, errors) {
  return names.map((name) => `  ✖ ${name}${errors.get(name) ? `\n${errors.get(name).replace(/^/gm, '      ')}` : ''}`).join('\n');
}

// A test's name as a pattern that matches only it.
function escape(name) {
  return `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`;
}

// Quoted for the shell.
function quote(text) {
  return `'${text.replaceAll("'", "'\\''")}'`;
}

function seconds(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}
