// npm test: every test file at once, as many at a time as the computer has
// cores for, with the end-to-end tests shared out between a few processes,
// each with a browser and servers of its own (E2E_SHARD in test/e2e.test.js).
// Whatever took longest last time starts first, so nothing long is left to
// run on its own at the end. A file that passes gets a line; one that fails
// gets everything it printed. A file that fails runs again, just its failed
// tests (node's --test-rerun-failures), up to TEST_RETRIES times (1), and
// passes if they do: the tests that passed only then are named at the end,
// each with what it failed with first, which is all there is to say why a
// flaky test failed (TEST_SUMMARY's flakes keep it for the admin page).
//   npm test -- --touch    also the end-to-end tests with no mouse, as on a touch screen
//   npm test -- <files or node --test flags>    plain node --test, on just those
// E2E_SHARDS (how many processes share the end-to-end tests, for each of mouse
// and touch), TEST_JOBS (how many run at once) and E2E_JOBS (how many of
// those can be end-to-end ones) change how it shares them out. While the
// computer is short of memory, no more start until it eases (memoryShort).
// TEST_SUMMARY names a file to write how it went to, as JSON: the counts, and
// how long each test file and share took (check.mjs times each run with it).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, freemem, tmpdir } from 'node:os';
import { join } from 'node:path';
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
  // Where each job's run keeps which of its tests passed, for running only the failed ones again.
  const states = mkdtempSync(join(tmpdir(), 'kids-world-test-'));
  jobs.forEach((job, k) => Object.assign(job, { state: join(states, `${k}.json`), attempt: 0, flaky: [], errors: new Map(), ms: 0, again: 0 }));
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
      const child = spawn(process.execPath, [...FLAGS, '--test-reporter=spec', `--test-rerun-failures=${job.state}`, job.file], { env: { ...env, ...color, ...job.env }, stdio: ['ignore', 'pipe', 'pipe'] });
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
        const count = (what) => Number(plain.match(new RegExp(`^ℹ ${what} (\\d+)$`, 'm'))?.[1] ?? 0);
        const names = plain.split('✖ failing tests:')[1]?.match(/^✖ .+(?= \([\d.]+ms\)$)/gm) ?? [];
        const last = code === 0 || job.attempt >= retries;
        // A rerun reports the tests that passed before as passing, so only the last run counts.
        if (last) for (const what of Object.keys(counts)) counts[what] += count(what);
        if (code === 0) {
          console.log(`✔ ${job.name}: ${count('tests')} tests, ${seconds(took)}${job.attempt ? `, passing on run ${job.attempt + 1}` : ''}`);
          for (const name of new Set(job.flaky)) {
            flaky.push(`${name.slice(2)} (${job.name})`);
            flakes.push({ test: name.slice(2), job: job.name, error: job.errors.get(name) ?? null });
          }
        } else if (!last) {
          console.log(`↻ ${job.name}: failed after ${seconds(took)} (exit ${code}), running ${names.length > 1 ? `its ${names.length} failed tests` : names.length ? 'its failed test' : 'it'} again:${names.map((name) => `\n  ${name}`).join('')}`);
          job.flaky.push(...names);
          for (const [name, error] of failures(plain)) if (!job.errors.has(name)) job.errors.set(name, error);
          job.attempt++;
          waiting.unshift(job);
        } else {
          failed.push(job.name);
          console.log(`\n✖ ${job.name}: failed after ${seconds(took)} (exit ${code})\n${output.trimEnd()}\n`);
          // A failed test of a share, to run again by itself (and at its own line, which a share does not report).
          if (job.e2e) for (const name of new Set(names)) again.push(`${job.env.E2E_NO_MOUSE ? 'E2E_NO_MOUSE=1 ' : ''}node --test --test-force-exit --test-name-pattern=${quote(escape(name.slice(2)))} ${job.file}`);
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
  rmSync(states, { recursive: true, force: true });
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
// reporter's output, by its line there (as ✖ and its name): its error, and of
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
    if (error) found.set(lines[at].replace(/ \([\d.]+ms\)$/, ''), error.length > ERROR_MAX ? `${error.slice(0, ERROR_MAX)}…` : error);
  }
  return found;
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
