// The workers' sessions on the admin page, shown the way Claude Code's
// desktop app shows its own: every talk a worker had with its model (its
// run logs, server/ctb-runs.js) in a sidebar, newest first and by day, each
// with how it went; and the one picked as a conversation. The task comes
// first, as the worker was given it; then each answer, its thinking folded
// away, its words, and its tool calls as short lines that open to what each
// was given and what came back: an edit as a diff, a test with how it went,
// a look with its pictures, which stay in view. Calls that only look about
// (reads, searches) are gathered into one line between those that change or
// check something. The worker's plan stays under the conversation as a
// checklist, and a side pane lists the files it changed, edit by edit, and
// every picture it took. While a task goes on, its new events are fetched
// every few seconds, the view kept at the bottom when it was there; a box
// sends the worker a message, which it reads before its next answer, and
// Stop ends its task, its work kept on its branch. Markdown from the models
// and the issues is shown only once DOMPurify has made it safe: this page
// can change everything the keeper keeps.
import { diffLines } from '/vendor/diff/index.js';
import { marked } from '/vendor/marked.js';
import DOMPurify from '/vendor/purify.js';

const POLL_MS = 3000;
const KIND = { task: ['🛠️', 'Task'], idea: ['💡', 'Idea'], bug: ['🐞', 'Problem'], proposal: ['📝', 'Proposal'] };
// Calls that only look about, gathered up between those that change or check something.
const QUIET = new Set(['list', 'read', 'search', 'diff', 'plan']);
// Long diffs and outputs: this many lines, the rest a click away.
const LINES_SHOWN = 300;
// Unchanged lines in a row a diff shows whole; more are folded to a line,
// with this many kept each side.
const SAME_RUN = 8;
const SAME_EDGE = 3;
const num = new Intl.NumberFormat();
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const dayName = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const send = (path, body) => fetch(`/admin/api/ctb${path}`, { method: 'POST', cache: 'no-store', headers: { 'X-Kids-World-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
const plural = (n, one, many) => `${num.format(n)} ${n === 1 ? one : many}`;

function took(ms) {
  if (ms < 10000) return `${(Math.max(0, ms) / 1000).toFixed(1)} s`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

// Small line icons, drawn here rather than taken from an icon set for a
// dozen shapes: a folder, a file, a lens, a pencil, a flask, an eye…
const ICONS = {
  list: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  read: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4',
  write: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14h6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  test: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9',
  look: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
  diff: 'M12 4v8M8 8h8M8 18h8',
  plan: 'M4 7l2 2 3-3M12 8h8M4 15l2 2 3-3M12 16h8',
  done: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM8 12l3 3 5-6',
  give_up: 'M5 21V4M5 4h11l-2 4 2 4H5',
  group: 'M4 6h16M4 12h16M4 18h10',
  note: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8v5M12 16h.01',
  system: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  send: 'M12 19V5M6 11l6-6 6 6',
  stop: 'M7 7h10v10H7z',
  back: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
};

function icon(name, cls = 'cc-icon') {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[name] ?? ICONS.note);
  svg.append(path);
  return svg;
}

// Markdown made safe: no HTML of the model's own beyond what Markdown
// makes, no pictures from elsewhere, and links (to the web only) opening in
// a new tab.
const SAFE = {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'del', 's', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  ALLOWED_ATTR: ['href', 'title', 'start'],
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i,
};
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName !== 'A') return;
  node.setAttribute('target', '_blank');
  node.setAttribute('rel', 'noopener noreferrer');
});

function markdown(text, cls = '') {
  const el = document.createElement('div');
  el.className = `cc-md ${cls}`.trim();
  el.innerHTML = DOMPurify.sanitize(marked.parse(String(text ?? ''), { gfm: true, async: false }), SAFE);
  return el;
}

// A model's answer: its words, from an answer with tools called natively
// ({ content, tool_calls }); or the JSON it answered with (an idea read, a
// proposal thought up).
function answerOf(raw) {
  const text = String(raw ?? '');
  try {
    const v = JSON.parse(text);
    if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.tool_calls)) return { prose: String(v.content ?? '').trim() };
    if (v && typeof v === 'object') return { prose: '', json: v };
  } catch {}
  return { prose: text.trim() };
}

// A result without what the agent put round it for the model: the "Result
// of …:" line before it, and the step count after it.
const bare = (result, tool) =>
  String(result ?? '')
    .replace(new RegExp(`^Result of ${tool}:\\n`), '')
    .replace(/\n\(Step \d+ of \d+[\s\S]*\)$/, '')
    .trimEnd();

// old to now, line by line: { rows: [[kind, number, text]], plus, minus },
// the lines numbered from from (the line of the file the edit was at), when
// known. A last line is the same with or without its newline, as an edit's
// text often ends without one.
function diffOf(old, now, from = 0) {
  const rows = [];
  let [plus, minus, line] = [0, 0, from];
  for (const part of diffLines(String(old ?? ''), String(now ?? ''), { ignoreNewlineAtEof: true })) {
    if (!part.value) continue;
    for (const text of part.value.replace(/\n$/, '').split('\n')) {
      if (part.added) plus++;
      if (part.removed) minus++;
      rows.push([part.added ? 'add' : part.removed ? 'del' : 'same', !part.removed && from ? line++ : '', text]);
    }
  }
  return { rows, plus, minus };
}

// A git diff's lines (the diff tool's output), each marked as git means it.
function gitRows(text) {
  return String(text)
    .split('\n')
    .map((l) => [/^(\+\+\+|---|diff --git|index )/.test(l) ? 'file' : l.startsWith('@@') ? 'hunk' : l.startsWith('+') ? 'add' : l.startsWith('-') ? 'del' : 'same', '', l]);
}

export function sessionsPanel({ h, ago, opened }) {
  // A fold whose inside is made the first time it opens (at once when it was
  // open before), so a long run's many folds cost nothing until read. Its
  // open state is kept in opened from one drawing to the next.
  function fold(key, cls, summary, make, attrs = {}) {
    const el = h('details', { class: cls, ...attrs }, h('summary', {}, ...[summary].flat()));
    let made = false;
    el.fill = () => {
      if (made) return;
      made = true;
      el.append(...[make()].flat().filter(Boolean));
    };
    if (opened.has(key)) {
      el.open = true;
      el.fill();
    }
    el.addEventListener('toggle', () => {
      if (el.open) {
        opened.add(key);
        el.fill();
      } else opened.delete(key);
    });
    return el;
  }

  // Text in a box, long text cut to its first lines with a button for the rest.
  function textBox(text, cls = 'cc-out') {
    const lines = String(text ?? '').split('\n');
    const pre = h('pre', { class: cls }, lines.length > LINES_SHOWN ? lines.slice(0, LINES_SHOWN).join('\n') : text);
    if (lines.length <= LINES_SHOWN) return pre;
    const more = h('button', { type: 'button', class: 'small quiet' }, `Show all ${num.format(lines.length)} lines`);
    more.onclick = () => {
      pre.textContent = text;
      more.remove();
    };
    return [pre, more];
  }

  // Diff rows as a box: long runs of unchanged lines folded to a line.
  function diffBox(rows, cls = '') {
    const out = [];
    for (let k = 0; k < rows.length; ) {
      let end = k;
      while (end < rows.length && rows[end][0] === 'same') end++;
      if (end - k > SAME_RUN) {
        const hidden = rows.slice(k + SAME_EDGE, end - SAME_EDGE);
        out.push(...rows.slice(k, k + SAME_EDGE), ['skip', hidden.length], ...rows.slice(end - SAME_EDGE, end));
        k = end;
      } else if (end > k) {
        out.push(...rows.slice(k, end));
        k = end;
      } else out.push(rows[k++]);
    }
    const shown = out.slice(0, LINES_SHOWN);
    const line = ([kind, n, text]) => (kind === 'skip' ? h('div', { class: 'cc-line skip' }, h('span', { class: 'cc-ln' }), h('span', { class: 'cc-sign' }, '⋯'), h('span', {}, `${plural(n, 'unchanged line', 'unchanged lines')}`)) : h('div', { class: `cc-line ${kind}` }, h('span', { class: 'cc-ln' }, n === '' ? '' : String(n)), h('span', { class: 'cc-sign' }, kind === 'add' ? '+' : kind === 'del' ? '−' : ''), h('span', {}, text)));
    return h('div', { class: `cc-diff ${cls}`.trim() }, ...shown.map(line), out.length > LINES_SHOWN ? h('div', { class: 'cc-line skip' }, h('span', { class: 'cc-ln' }), h('span', { class: 'cc-sign' }, '⋯'), h('span', {}, `${plural(out.length - LINES_SHOWN, 'more line', 'more lines')}`)) : null);
  }

  // ---------------------------------------------------------------- the frame

  const filter = h('input', { type: 'search', class: 'cc-filter', placeholder: 'Filter sessions', 'aria-label': 'Filter sessions', autocomplete: 'off' });
  const chips = h('div', { class: 'cc-chips', role: 'group', 'aria-label': 'Whose sessions' });
  const list = h('nav', { class: 'cc-list', 'aria-label': 'Sessions' });
  const side = h('aside', { class: 'cc-side' }, h('div', { class: 'cc-side-top' }, filter, chips), list);
  const head = h('header', { class: 'cc-head' });
  const log = h('div', { class: 'cc-log', 'aria-live': 'polite' });
  const scroller = h('div', { class: 'cc-scroll' }, log);
  const plan = h('div', { class: 'cc-plan', hidden: true });
  const working = h('div', { class: 'cc-working', role: 'status', hidden: true });
  const box = h('textarea', { rows: 1, 'aria-label': 'Message the worker', title: 'The worker reads it before its next answer. Enter sends, Shift+Enter starts a new line.' });
  const sendButton = h('button', { type: 'submit', class: 'cc-send', title: 'Send (Enter)', 'aria-label': 'Send' }, icon('send'));
  const stopButton = h('button', { type: 'button', class: 'cc-stop', title: 'Stop the worker', 'aria-label': 'Stop', hidden: true }, icon('stop'));
  const said = h('div', { class: 'cc-said muted', 'aria-live': 'polite' });
  const composer = h('form', { class: 'cc-composer' }, box, stopButton, sendButton);
  const dock = h('div', { class: 'cc-dock' }, h('div', { class: 'cc-dock-in' }, plan, working, composer, said));
  const empty = h('div', { class: 'cc-empty' }, h('p', {}, 'Pick a session to see it as the worker went: what it was asked, what it thought, each step and what came of it.'));
  const main = h('div', { class: 'cc-main' }, empty, head, scroller, dock);
  const paneTabs = h('div', { class: 'cc-pane-tabs', role: 'tablist' });
  const paneBody = h('div', { class: 'cc-pane-body' });
  const pane = h('aside', { class: 'cc-pane', hidden: true, 'aria-label': 'Changes and pictures' }, paneTabs, paneBody);
  const lightImg = h('img', { alt: '' });
  const lightCaption = h('div', { class: 'cc-light-caption' });
  const light = h('dialog', { class: 'cc-light', 'aria-label': 'Picture' }, h('div', { class: 'cc-light-bar' }, lightCaption, h('button', { type: 'button', class: 'quiet', onclick: () => showPicture(-1) }, '‹'), h('button', { type: 'button', class: 'quiet', onclick: () => showPicture(1) }, '›'), h('button', { type: 'button', class: 'quiet', 'aria-label': 'Close', onclick: () => light.close() }, icon('close'))), lightImg);
  const el = h('section', { id: 'ctb-runs', class: 'cc' }, side, main, pane, light);

  let runs = [];
  let who = null;
  let shown = null;
  // The run shown: { summary, events, live }, and what was made of it.
  let data = null;
  let view = null;
  let timer = 0;
  // Each fetch's number: an answer to an older one is dropped.
  let ticket = 0;
  let paneOn = null;
  let picture = 0;

  // The view fills the window below the page's header.
  const fit = () => {
    if (!el.checkVisibility?.()) return;
    const top = el.getBoundingClientRect().top + scrollY;
    el.style.height = `${Math.max(440, innerHeight - top - 12)}px`;
  };
  addEventListener('resize', fit);
  new ResizeObserver(fit).observe(document.body);

  // ---------------------------------------------------------------- the list

  const status = (s) => (!s.endedAt ? 'run' : s.ok ? 'ok' : s.stopped ? 'cut' : s.halted ? 'halt' : 'bad');
  const STATUS = { run: 'Working', ok: 'Done', bad: 'Not done', cut: 'Cut off', halt: 'Stopped' };
  const titleOf = (s) => (s.issue ? `#${s.issue.number} ${s.issue.title}` : s.title || KIND[s.kind]?.[1] || s.kind);
  const dayOf = (t) => {
    const d = new Date(t);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return dayName.format(d);
  };

  function renderList() {
    const names = [...new Map(runs.map((r) => [r.k, r.worker])).entries()].sort((a, b) => a[0] - b[0]);
    chips.replaceChildren(...[[null, 'Everyone'], ...names].map(([k, name]) => h('button', { type: 'button', class: `chip${who === k ? ' on' : ''}`, 'aria-pressed': String(who === k), onclick: () => pick(k) }, name)));
    const words = filter.value.trim().toLowerCase();
    const mine = runs.filter((r) => (who === null || r.k === who) && (!words || `${titleOf(r)} ${r.worker} ${r.kind} ${KIND[r.kind]?.[1] ?? ''} ${r.model}`.toLowerCase().includes(words)));
    const rows = [];
    let last = '';
    for (const r of mine) {
      const d = dayOf(r.at);
      if (d !== last) rows.push(h('h5', { class: 'cc-day' }, (last = d)));
      const st = status(r);
      rows.push(
        h(
          'button',
          { type: 'button', class: `cc-item${r.id === shown ? ' picked' : ''}`, 'aria-current': r.id === shown ? 'true' : null, 'data-id': r.id, onclick: () => open(r.id) },
          h('span', { class: `cc-dot ${st}`, title: STATUS[st] }),
          h(
            'span',
            { class: 'cc-item-main' },
            h('span', { class: 'cc-item-title' }, `${KIND[r.kind]?.[0] ?? ''} ${titleOf(r)}`),
            h('span', { class: 'cc-item-sub' }, [r.worker, ago(r.at), r.kind === 'task' ? plural(r.steps, 'step', 'steps') : plural(r.calls, 'answer', 'answers'), r.pictures ? `${r.pictures} 📷` : ''].filter(Boolean).join(' · ')),
          ),
        ),
      );
    }
    list.replaceChildren(...(rows.length ? rows : [h('p', { class: 'muted cc-none' }, runs.length ? 'None match.' : 'None yet: each talk a worker has with its model shows here.')]));
  }
  filter.addEventListener('input', renderList);

  function pick(k, { latest = false } = {}) {
    who = k;
    renderList();
    const first = runs.find((r) => k === null || r.k === k);
    if (latest && first) open(first.id);
  }

  // ---------------------------------------------------------------- a run

  async function open(id) {
    clearTimeout(timer);
    if (shown !== id) {
      data = null;
      view = null;
      head.replaceChildren(h('p', { class: 'muted cc-loading' }, 'Loading…'));
      log.replaceChildren();
    }
    shown = id;
    renderList();
    layout();
    if (location.hash.startsWith('#ctb/runs')) history.replaceState(null, '', `#ctb/runs/${id}`);
    await fetchRun(id, true);
  }

  // The run's events since those already here (all of them, at first), and
  // how it goes now.
  async function fetchRun(id, first = false) {
    const mine = ++ticket;
    const from = data?.summary.id === id ? data.events.length : 0;
    let got = null;
    try {
      const res = await fetch(`/admin/api/ctb/runs/${id}?from=${from}`, { cache: 'no-store' });
      if (res.ok) got = await res.json();
    } catch {}
    if (shown !== id || mine !== ticket) return;
    if (!got) {
      if (!data) head.replaceChildren(h('p', { class: 'muted' }, 'That session is gone: only the newest are kept.'));
    } else {
      const before = data ? JSON.stringify([data.summary, data.live]) : '';
      if (!from) data = { summary: got.summary, events: got.events, live: got.live };
      else {
        data.events.push(...got.events);
        data.summary = got.summary;
        data.live = got.live;
      }
      if (first || got.events.length) render(first);
      else if (before !== JSON.stringify([data.summary, data.live])) {
        renderHead();
        renderQueued();
        renderDock();
      } else renderDock();
    }
    if (data && !data.summary.endedAt) timer = setTimeout(() => shown === id && poll(id), POLL_MS);
  }

  // The run fetched again now, not at the next poll: an answer to one already
  // on its way is dropped (ticket), as it may be from before what was just done.
  function refresh(id) {
    if (shown !== id) return;
    clearTimeout(timer);
    fetchRun(id);
  }

  // Again while it goes on, though not while the page or this tab is out of sight.
  function poll(id) {
    if (document.hidden || !el.checkVisibility?.()) {
      timer = setTimeout(() => shown === id && poll(id), POLL_MS);
      return;
    }
    fetchRun(id);
  }

  function close() {
    clearTimeout(timer);
    shown = null;
    data = null;
    view = null;
    if (location.hash.startsWith('#ctb/runs/')) history.replaceState(null, '', '#ctb/runs');
    renderList();
    render();
  }

  // Which parts show: the conversation once a run is here, a word while it
  // comes, and on a narrow screen the list or the run, not both.
  function layout() {
    const on = Boolean(data);
    el.classList.toggle('open', Boolean(shown));
    empty.hidden = Boolean(shown);
    head.hidden = !shown;
    scroller.hidden = !on;
    dock.hidden = !on;
    const paned = Boolean(on && paneOn && view);
    pane.hidden = !paned;
    el.classList.toggle('with-pane', paned);
  }

  // What a run's events make: the conversation's items, the plan as it
  // stands, the files changed edit by edit, and the pictures, in order.
  function itemsOf({ summary: s, events }) {
    const items = [];
    const changes = new Map();
    const pictures = [];
    const waiting = new Map();
    let plan = null;
    let turn = null;
    for (const [i, e] of events.entries()) {
      if (e.type === 'start') {
        const messages = e.messages ?? [];
        if (messages[0]?.role === 'system') items.push({ type: 'system', i, text: messages[0].content });
        for (const m of messages.filter((x) => x.role !== 'system')) items.push({ type: 'user', i, text: m.content, label: s.kind === 'task' ? 'The task' : 'Asked', at: e.at });
        if (e.resumed) items.push({ type: 'resumed', i, id: e.resumed });
      } else if (e.type === 'call') {
        turn = { type: 'turn', i, call: e, calls: [], ...answerOf(e.raw) };
        items.push(turn);
      } else if (e.type === 'pictures') {
        waiting.set(e.id, e);
      } else if (e.type === 'step') {
        const tool = e.step?.tool;
        if (tool === 'message') items.push({ type: 'user', i, text: e.step.text ?? e.result, label: 'You', at: e.at, mine: true });
        else if (tool === 'gate' || tool === 'carry') items.push({ type: 'notice', i, tool, text: e.result, at: e.at });
        else if (!tool) {
          // An answer that called no tool, and what it was told.
          if (turn && turn.call?.step === e.n) {
            turn.nostep = e.result;
            turn.prose ||= String(e.step?.said ?? '').trim();
          } else items.push({ type: 'note', i, text: e.result, at: e.at });
        } else {
          const shot = waiting.get(e.step.id);
          waiting.delete(e.step.id);
          const c = { i, n: e.n, at: e.at, step: e.step, result: e.result, pictures: (shot?.pictures ?? []).map((p) => ({ ...p, url: p.file ? `/admin/api/ctb/runs/${encodeURIComponent(s.id)}/pictures/${p.file}` : '', n: e.n, tool })) };
          if (turn && turn.call?.step === e.n) turn.calls.push(c);
          else items.push((turn = { type: 'turn', i, call: null, calls: [c], prose: '' }));
          pictures.push(...c.pictures.filter((p) => p.url));
          const noted = tool === 'plan' && /^Result of plan:\nNoted: step (\d+) of (\d+)/.exec(e.result);
          if (noted) {
            const steps = Array.isArray(e.step.steps) ? e.step.steps.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
            plan = { steps: steps.length ? steps : (plan?.steps ?? []), now: Number(noted[1]), n: e.n };
          }
          const changed = (tool === 'edit' && /^Result of edit:\nEdited /.test(e.result)) || (tool === 'write' && /^Result of write:\nWrote /.test(e.result));
          if (changed) {
            const path = String(e.step.path ?? '').trim().replace(/^(\.\/)+/, '');
            c.diff = tool === 'edit' ? diffOf(e.step.old, e.step.new, Number(/ at line (\d+)\./.exec(e.result)?.[1] ?? 0)) : diffOf('', e.step.content, 1);
            const f = changes.get(path) ?? { path, plus: 0, minus: 0, edits: [] };
            f.plus += c.diff.plus;
            f.minus += c.diff.minus;
            f.edits.push(c);
            changes.set(path, f);
          }
        }
      } else if (e.type === 'note') items.push({ type: 'note', i, text: e.text, at: e.at });
      else if (e.type === 'end') items.push({ type: 'end', i, e });
    }
    // Turns that only looked about, one after another, gathered into one line.
    const quiet = (it) => it.type === 'turn' && !it.prose && it.json === undefined && !it.call?.error && !it.nostep && it.calls.length && it.calls.every((c) => QUIET.has(c.step.tool));
    const out = [];
    let run = [];
    const flush = () => {
      if (run.length > 1) out.push({ type: 'group', i: run[0].i, turns: run });
      else out.push(...run);
      run = [];
    };
    for (const it of items) {
      if (quiet(it)) run.push(it);
      else {
        flush();
        out.push(it);
      }
    }
    flush();
    return { items: out, plan, changes, pictures };
  }

  // ---------------------------------------------------------------- drawing

  function render(first = false) {
    if (!data) {
      view = null;
      layout();
      return;
    }
    view = itemsOf(data);
    layout();
    const follow = first || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 60;
    const keep = scroller.scrollTop;
    renderHead();
    log.replaceChildren(...view.items.map(itemEl).filter(Boolean));
    renderQueued();
    renderDock();
    renderPane();
    if (follow) scroller.scrollTop = scroller.scrollHeight;
    else scroller.scrollTop = keep;
  }

  function renderHead() {
    const s = data.summary;
    const st = status(s);
    const u = s.promptTokens ? ` (${Math.round(((s.cachedTokens ?? 0) / s.promptTokens) * 100)}% cached)` : '';
    const toggle = (what, label, count) => h('button', { type: 'button', class: `small${paneOn === what ? ' on' : ''}`, 'aria-pressed': String(paneOn === what), onclick: () => showPane(paneOn === what ? null : what) }, label, count ? h('span', { class: 'badge' }, String(count)) : null);
    const files = view?.changes.size ?? 0;
    head.replaceChildren(
      h('button', { type: 'button', class: 'quiet small cc-back', 'aria-label': 'All sessions', onclick: close }, icon('back')),
      h(
        'div',
        { class: 'cc-head-main' },
        h('h3', {}, h('span', { class: 'cc-kind', title: KIND[s.kind]?.[1] ?? s.kind }, KIND[s.kind]?.[0] ?? ''), ' ', s.issue ? h('a', { href: s.issue.url, target: '_blank', rel: 'noopener' }, titleOf(s)) : titleOf(s), ' ', h('span', { class: `cc-pill ${st}` }, st === 'run' ? h('span', { class: 'cc-spark' }, '✻') : null, STATUS[st])),
        h('div', { class: 'cc-head-sub' }, [s.worker, s.model, `started ${ago(s.at)}`, took((s.endedAt || Date.now()) - s.at), s.kind === 'task' ? plural(s.steps, 'step', 'steps') : null, `${plural(s.calls, 'answer', 'answers')}${s.failed ? ` (${s.failed} failed)` : ''}`, `${compact.format(s.promptTokens)} tokens in${u}, ${compact.format(s.tokens)} out`].filter(Boolean).join(' · ')),
      ),
      h(
        'div',
        { class: 'cc-head-actions' },
        s.url ? h('a', { class: 'button small', href: s.url, target: '_blank', rel: 'noopener' }, 'Pull request ↗') : null,
        s.kind === 'task' ? toggle('changes', 'Changes', files) : null,
        view?.pictures.length ? toggle('pictures', 'Pictures', view.pictures.length) : null,
        h('a', { class: 'button small', href: `/admin/api/ctb/runs/${s.id}.txt`, download: `ctb-run-${s.id}.txt`, title: 'Everything the model was given and answered, as text another model can read' }, 'Transcript'),
        h('button', { type: 'button', class: 'small', title: 'Copy the transcript', onclick: (e) => copy(s.id, e.currentTarget) }, 'Copy'),
      ),
    );
  }

  async function copy(id, button) {
    try {
      const res = await fetch(`/admin/api/ctb/runs/${id}.txt`, { cache: 'no-store' });
      await navigator.clipboard.writeText(await res.text());
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Could not copy';
    }
    setTimeout(() => (button.textContent = 'Copy'), 2000);
  }

  const key = (what) => `cc:${data.summary.id}:${what}`;

  function itemEl(it) {
    if (it.type === 'system') return fold(key(`sys${it.i}`), 'cc-system', [icon('system'), `System prompt · ${plural(it.text.length, 'character', 'characters')}`], () => textBox(it.text, 'cc-out cc-prompt'));
    if (it.type === 'user') return userEl(it);
    if (it.type === 'resumed') return h('div', { class: 'cc-notice' }, icon('note'), 'Carries on from ', h('button', { type: 'button', class: 'link', onclick: () => open(it.id) }, 'the session a restart cut off'), ': its steps were given back to the model.');
    if (it.type === 'turn') return turnEl(it);
    if (it.type === 'group') return groupEl(it);
    if (it.type === 'notice') {
      const [title] = it.text.split('\n');
      return h('div', { class: 'cc-notice warn' }, icon('note'), h('div', {}, h('b', {}, it.tool === 'gate' ? 'The unit tests failed after done. ' : 'Out of steps: carrying on. '), title.length > 200 ? `${title.slice(0, 200)}…` : title, fold(key(`n${it.i}`), 'cc-more', 'All it was told', () => textBox(it.text))));
    }
    if (it.type === 'note') return h('div', { class: 'cc-notice' }, icon('note'), h('div', {}, h('time', {}, clock.format(it.at)), ' ', it.text.length > 300 ? [`${it.text.slice(0, 300)}…`, fold(key(`n${it.i}`), 'cc-more', 'All of it', () => textBox(it.text))] : it.text));
    if (it.type === 'end') return endEl(it.e);
    return null;
  }

  function userEl(it) {
    const bubble = h('div', { class: 'cc-bubble' }, markdown(it.text));
    const long = it.text.length > 900 || it.text.split('\n').length > 16;
    if (long) {
      bubble.classList.add('clamped');
      bubble.append(h('button', { type: 'button', class: 'small quiet cc-unclamp', onclick: (e) => (bubble.classList.remove('clamped'), e.currentTarget.remove()) }, 'Show all'));
    }
    return h('div', { class: `cc-user${it.mine ? ' mine' : ''}`, 'data-i': it.i }, bubble, h('div', { class: 'cc-who' }, it.label, it.at ? ` · ${clock.format(it.at)}` : '', it.queued ? ' · waiting for its next answer' : ''));
  }

  // The messages sent that the worker has not read yet, after the conversation.
  function renderQueued() {
    for (const old of log.querySelectorAll('.cc-user.queued')) old.remove();
    for (const text of data?.live?.queued ?? []) {
      const q = userEl({ text, label: 'You', mine: true, queued: true });
      q.classList.add('queued');
      log.append(q);
    }
  }

  function thinking(t) {
    const c = t.call;
    if (!c) return null;
    const u = c.usage;
    const title = [u ? `${num.format(u.prompt ?? 0)} tokens in (${num.format(u.cached ?? 0)} cached), ${num.format(u.completion ?? 0)} out (${num.format(u.reasoning ?? 0)} thinking)` : '', c.finish ? `stopped: ${c.finish}` : '', c.model].filter(Boolean).join(' · ');
    if (!c.reasoning) return null;
    return fold(key(`r${t.i}`), 'cc-think', [h('span', { class: 'cc-spark still' }, '✻'), `Thought for ${took(c.ms)}`], () => h('div', { class: 'cc-think-text' }, c.reasoning), { title });
  }

  function turnEl(t) {
    return h(
      'div',
      { class: `cc-turn${t.call?.error ? ' failed' : ''}`, 'data-i': t.i },
      thinking(t),
      t.prose ? markdown(t.prose, 'cc-said-md') : null,
      t.json !== undefined ? h('pre', { class: 'cc-out cc-json' }, JSON.stringify(t.json, null, 2)) : null,
      ...t.calls.flatMap(callEls),
      t.nostep ? h('div', { class: 'cc-sub-notice' }, 'No tool called, so it was told to take a step.') : null,
      t.call?.error ? h('div', { class: 'cc-error' }, `The model failed: ${t.call.error}`) : null,
    );
  }

  const GROUP_WORDS = { read: ['read', 'file', 'files'], search: ['searched', 'pattern', 'patterns'], list: ['listed', 'folder', 'folders'], diff: ['looked over the changes', '', ''], plan: ['updated the plan', '', ''] };
  function groupEl(g) {
    const calls = g.turns.flatMap((t) => t.calls);
    const by = new Map();
    for (const c of calls) {
      const tool = c.step.tool;
      const set = by.get(tool) ?? new Set();
      set.add(tool === 'read' ? c.step.path : tool === 'search' ? c.step.query : tool === 'list' ? c.step.path || '.' : tool);
      by.set(tool, set);
    }
    const words = ['read', 'search', 'list', 'diff', 'plan']
      .filter((t) => by.has(t))
      .map((t) => {
        const [verb, one, many] = GROUP_WORDS[t];
        return one ? `${verb} ${plural(by.get(t).size, one, many)}` : verb;
      });
    const said = words.join(', ');
    const steps = [g.turns[0].call?.step ?? g.turns[0].calls[0].n, g.turns.at(-1).call?.step ?? g.turns.at(-1).calls[0].n];
    return fold(key(`g${g.i}`), 'cc-group', [icon('group'), h('span', { class: 'cc-verb' }, said.charAt(0).toUpperCase() + said.slice(1)), h('span', { class: 'cc-why' }, calls.at(-1).step.thought ? `— ${calls.at(-1).step.thought}` : ''), h('span', { class: 'cc-step' }, `steps ${steps[0]}–${steps[1]}`)], () => g.turns.map(turnEl), { 'data-calls': calls.map((c) => c.i).join(' ') });
  }

  // A call's line: what it did and to what, and how that went.
  function callLine(c) {
    const s = c.step;
    const out = bare(c.result, s.tool);
    const error = /^Error: /.test(out) || /^No more looking around/.test(out);
    let verb = s.tool;
    let target = '';
    // A path, a pattern or a file's tests in code's letters; words in the page's.
    const code = ['list', 'read', 'search', 'write', 'edit', 'test'].includes(s.tool);
    let meta = null;
    let tone = error ? 'err' : '';
    const plusMinus = (d) => [h('span', { class: 'cc-plus' }, `+${d.plus}`), ' ', h('span', { class: 'cc-minus' }, `−${d.minus}`)];
    switch (s.tool) {
      case 'list':
        [verb, target] = ['List', s.path || 'the project'];
        if (!error) meta = plural(out.split('\n').filter(Boolean).length, 'entry', 'entries');
        break;
      case 'read': {
        [verb, target] = ['Read', s.path ?? ''];
        const lines = /^.* \(lines (\d+)-(\d+) of (\d+)/.exec(out);
        if (/^You read these lines at step (\d+)/.test(out)) [meta, tone] = [`already read at step ${/step (\d+)/.exec(out)[1]}`, 'quiet'];
        else if (lines) meta = `lines ${lines[1]}–${lines[2]} of ${num.format(Number(lines[3]))}`;
        else if (/is a picture/.test(out)) meta = 'a picture';
        break;
      }
      case 'search': {
        [verb, target] = ['Search', `“${s.query ?? ''}”${s.path ? ` in ${s.path}` : ''}`];
        const hits = out.split('\n').filter((l) => /^(?:[^\s:][^:]*:)?\d+:/.test(l)).length;
        if (/^No matches/.test(out)) [meta, tone] = ['no matches', 'quiet'];
        else if (!error) meta = /\n… and (\d+) more matches$/.test(out) ? `${num.format(hits + Number(/and (\d+) more matches$/.exec(out)[1]))} matches` : plural(hits, 'match', 'matches');
        break;
      }
      case 'write':
        [verb, target] = ['Write', s.path ?? ''];
        if (c.diff) meta = h('span', { class: 'cc-plus' }, `+${c.diff.plus}`);
        if (/syntax error|not JSON/.test(out)) tone = 'warn';
        break;
      case 'edit':
        [verb, target] = ['Edit', s.path ?? ''];
        if (c.diff) meta = plusMinus(c.diff);
        if (/syntax error|not JSON/.test(out)) tone = 'warn';
        break;
      case 'test': {
        [verb, target] = ['Test', `${s.path ?? ''}${s.name ? ` “${s.name}”` : ''}${s.touch ? ' · touch' : ''}`];
        const pass = Number(/^(?:ℹ|#) pass (\d+)/m.exec(out)?.[1] ?? 0);
        const fail = Number(/^(?:ℹ|#) fail (\d+)/m.exec(out)?.[1] ?? 0);
        if (/^Stopped/.test(out)) [meta, tone] = ['stopped', 'quiet'];
        else if (/PASSED/.test(out.split('\n')[0])) [meta, tone] = [`✓ ${plural(pass, 'passed', 'passed')}`, 'ok'];
        else if (!error) [meta, tone] = [`✕ ${fail ? `${num.format(fail)} failed` : 'failed'}${pass ? `, ${num.format(pass)} passed` : ''}${/^Timed out/.test(out) ? ', timed out' : ''}`, 'err'];
        break;
      }
      case 'look': {
        const night = typeof s.time === 'number' && (s.time < 0.2 || s.time > 0.8);
        [verb, target] = ['Look', ['at the game', s.island && s.island !== 'flat' ? `on ${s.island}` : '', s.friend ? 'with a friend' : '', s.phone === true ? 'on a phone' : '', night ? 'at night' : '', s.monsters === true ? 'with monsters' : ''].filter(Boolean).join(' ')];
        if (/^It went wrong: /m.test(out) || /^Error: /.test(out)) tone = 'err';
        else if (/^Errors in the pages:/m.test(out)) tone = 'warn';
        meta = c.pictures.length ? plural(c.pictures.length, 'picture', 'pictures') : 'no pictures';
        break;
      }
      case 'diff': {
        [verb, target] = ['Diff', 'the changes so far'];
        const stat = /(\d+) files? changed(?:, (\d+) insertions?\(\+\))?(?:, (\d+) deletions?\(-\))?/.exec(out);
        if (stat) meta = [`${plural(Number(stat[1]), 'file', 'files')} `, ...plusMinus({ plus: Number(stat[2] ?? 0), minus: Number(stat[3] ?? 0) })];
        break;
      }
      case 'plan': {
        const noted = /^Noted: step (\d+) of (\d+), “([\s\S]*)”\.$/.exec(out);
        [verb, target] = ['Plan', noted ? `step ${noted[1]} of ${noted[2]}: ${noted[3]}` : ''];
        break;
      }
      case 'done':
        [verb, target, tone] = ['Done', s.title ?? '', /^Finished/.test(out) ? 'ok' : 'quiet'];
        if (!/^Finished/.test(out)) meta = out.split('\n')[0].slice(0, 120);
        break;
      case 'give_up':
        [verb, target, tone] = ['Gave up', '', 'err'];
        break;
    }
    if (error) meta = out.replace(/^Error: /, '').split('\n')[0].slice(0, 140);
    return { verb, target, code, meta, tone };
  }

  // A call: its line, opening to what it was given and what came back, and
  // its pictures below it, in view.
  function callEls(c) {
    const s = c.step;
    const { verb, target, code, meta, tone } = callLine(c);
    const row = fold(
      key(`c${c.i}`),
      `cc-tool ${tone}`.trim(),
      [icon(s.tool), h('span', { class: 'cc-verb' }, verb), target ? h('span', { class: `cc-target${code ? '' : ' plain'}` }, target) : null, meta ? h('span', { class: 'cc-meta' }, meta) : null, s.thought ? h('span', { class: 'cc-why' }, `— ${s.thought}`) : null, h('span', { class: 'cc-step', title: c.at ? `Step ${c.n} at ${clock.format(c.at)}` : '' }, `#${c.n}`)],
      () => detailOf(c),
      { 'data-i': c.i },
    );
    const after = [];
    if (c.pictures.length) after.push(picturesEl(c.pictures));
    if (s.tool === 'done' && s.summary) after.push(markdown(s.summary, 'cc-said-md cc-final'));
    if (s.tool === 'give_up' && s.summary) after.push(markdown(s.summary, 'cc-said-md cc-final'));
    return [row, ...after];
  }

  function detailOf(c) {
    const s = c.step;
    const out = bare(c.result, s.tool);
    const parts = [];
    if (s.thought && s.thought.length > 80) parts.push(h('p', { class: 'cc-thought' }, s.thought));
    const given = (label, value) => h('div', { class: 'cc-given' }, h('b', {}, label), ' ', value);
    if (s.tool === 'edit' || s.tool === 'write') {
      if (c.diff) parts.push(diffBox(c.diff.rows));
      else if (s.tool === 'edit') parts.push(diffBox(diffOf(s.old, s.new).rows));
      parts.push(h('div', { class: `cc-result${/^Error/.test(out) ? ' err' : ''}` }, out));
    } else if (s.tool === 'look') {
      const opts = [s.island ? `island ${s.island}` : '', s.monsters === true ? 'monsters' : '', s.clear === false ? 'not cleared' : '', typeof s.time === 'number' ? `time ${s.time}` : '', s.phone === true ? 'phone' : '', s.player ? `player ${JSON.stringify(s.player)}` : '', s.friend ? `friend ${JSON.stringify(s.friend)}` : ''].filter(Boolean);
      if (opts.length) parts.push(given('With', opts.join(' · ')));
      parts.push(h('pre', { class: 'cc-out cc-code' }, String(s.script ?? '')), textBox(out));
    } else if (s.tool === 'diff') {
      parts.push(diffBox(gitRows(out), 'git'));
    } else if (s.tool === 'plan') {
      if (Array.isArray(s.steps) && s.steps.length) parts.push(h('ol', { class: 'cc-plan-list' }, ...s.steps.map((x, k) => h('li', { class: k + 1 < s.now ? 'done' : k + 1 === s.now ? 'cc-now' : '' }, String(x)))));
      parts.push(h('div', { class: 'cc-result' }, out));
    } else if (s.tool === 'done' || s.tool === 'give_up') {
      parts.push(h('div', { class: 'cc-result' }, out));
    } else {
      if (s.tool === 'search') {
        const flags = [s.exact === true ? 'exactly as written' : '', s.ignore_case === true ? 'any case' : '', Number.isInteger(s.after) && s.after ? `${s.after} lines after each` : ''].filter(Boolean);
        if (flags.length) parts.push(given('Searched', flags.join(' · ')));
      }
      if (s.tool === 'test' && s.touch) parts.push(given('Played', 'as on a touch screen'));
      parts.push(textBox(out));
    }
    return h('div', { class: 'cc-detail' }, ...parts.flat());
  }

  function picturesEl(pics) {
    return h(
      'div',
      { class: 'cc-pics' },
      ...pics.map((p) => (p.url ? h('button', { type: 'button', class: 'cc-pic', title: p.name, onclick: () => showPicture(0, p) }, h('img', { src: p.url, alt: p.name, loading: 'lazy', decoding: 'async' }), h('span', {}, p.name)) : h('span', { class: 'cc-pic gone' }, `${p.name || 'A picture'}: not kept`))),
    );
  }

  function endEl(e) {
    const s = data.summary;
    const [cls, title] = e.ok ? ['ok', 'Done'] : e.stopped ? ['cut', 'Cut off'] : e.halted ? ['cut', 'Stopped'] : ['bad', 'Not done'];
    const [first, ...rest] = String(e.why ?? '').split('\n');
    return h(
      'div',
      { class: `cc-end ${cls}` },
      h('div', { class: 'cc-end-head' }, icon(e.ok ? 'done' : 'note'), h('b', {}, title), h('span', { class: 'muted' }, ` · ${clock.format(e.at)} · after ${took(e.at - s.at)}`)),
      first ? h('div', {}, first) : null,
      rest.join('\n').trim() ? fold(key(`end${e.at}`), 'cc-more', 'More', () => markdown(rest.join('\n'))) : null,
      e.url ? h('div', {}, h('a', { href: e.url, target: '_blank', rel: 'noopener' }, e.url)) : null,
    );
  }

  // Under the conversation: the plan as a checklist, what the worker is
  // doing now, and the box to send it a message, with Stop.
  function renderDock() {
    const s = data?.summary;
    const live = data?.live ?? null;
    const p = view?.plan;
    plan.hidden = !p?.steps.length;
    if (p?.steps.length) {
      const allDone = s?.endedAt && s.ok;
      const current = Math.min(p.now, p.steps.length);
      // Open while the worker works, as Claude's task list is; shut, it stays shut.
      if (!opened.has(key('plan-seen'))) {
        opened.add(key('plan-seen'));
        if (!s.endedAt) opened.add(key('plan'));
      }
      plan.replaceChildren(
        fold(key('plan'), 'cc-plan-fold', [icon('plan'), h('b', {}, 'Plan'), h('span', { class: 'muted' }, allDone ? ` · all ${p.steps.length} steps` : ` · step ${current} of ${p.steps.length}: ${p.steps[current - 1]}`)], () =>
          h('ol', { class: 'cc-plan-list' }, ...p.steps.map((x, k) => h('li', { class: allDone || k + 1 < current ? 'done' : k + 1 === current && !s?.endedAt ? 'cc-now' : k + 1 === current ? 'stopped' : '' }, x))),
        ),
      );
    }
    const going = s && !s.endedAt;
    working.hidden = !going;
    if (going) working.replaceChildren(h('span', { class: 'cc-spark' }, '✻'), h('span', {}, live?.stopping ? 'Stopping…' : `${live?.doing?.replace(/^#\d+: /, '') || 'Working'}…`), h('span', { class: 'muted' }, [took(Date.now() - s.at), live ? `step ${live.step} of ${live.of}` : ''].filter(Boolean).join(' · ')));
    const can = Boolean(live) && !live.stopping;
    // Over, there is no one to send a word to.
    composer.hidden = !going;
    box.disabled = !can;
    sendButton.disabled = !can;
    stopButton.hidden = !live;
    stopButton.disabled = !can;
    box.placeholder = !s ? '' : can ? `Message ${s.worker.replace(/\s*\p{Extended_Pictographic}+$/u, '')}…` : live?.stopping ? 'Stopping…' : going ? 'Only a task’s worker reads messages.' : 'This session has ended.';
  }

  async function say() {
    const text = box.value.trim();
    if (!text || !data?.live) return;
    sendButton.disabled = true;
    said.textContent = '';
    const id = shown;
    const res = await send(`/runs/${id}/message`, { text }).catch(() => null);
    const got = await res?.json().catch(() => null);
    if (shown !== id) return;
    if (!res?.ok) said.textContent = got?.error ?? 'That did not go: is the keeper still running?';
    else {
      box.value = '';
      box.style.height = '';
      data.live = got.live;
      renderQueued();
      scroller.scrollTop = scroller.scrollHeight;
    }
    renderDock();
    // At once, so a fetch already on its way cannot show the run as it was before.
    if (res?.ok) refresh(id);
  }

  async function stop() {
    const s = data?.summary;
    if (!s || !data.live) return;
    if (!confirm(`Stop ${s.worker} working on ${titleOf(s)}? What it changed is kept on its branch, and the task is marked stuck until the “ctb: stuck” label comes off.`)) return;
    const res = await send(`/runs/${s.id}/stop`).catch(() => null);
    const got = await res?.json().catch(() => null);
    if (!res?.ok) said.textContent = got?.error ?? 'That did not go: is the keeper still running?';
    else if (data?.summary.id === s.id) data.live = got.live;
    renderDock();
    if (res?.ok) refresh(s.id);
  }

  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    say();
  });
  box.addEventListener('keydown', (e) => {
    // Enter sends, as in Claude's app; never while a Korean word is still being typed.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      say();
    }
  });
  box.addEventListener('input', () => {
    box.style.height = 'auto';
    box.style.height = `${Math.min(180, box.scrollHeight)}px`;
  });
  stopButton.addEventListener('click', stop);

  // ---------------------------------------------------------------- the pane

  function showPane(what) {
    paneOn = what;
    renderHead();
    renderPane();
  }

  function renderPane() {
    layout();
    if (pane.hidden) return;
    const tab = (what, label) => h('button', { type: 'button', role: 'tab', class: `small${paneOn === what ? ' on' : ''}`, 'aria-selected': String(paneOn === what), onclick: () => showPane(what) }, label);
    paneTabs.replaceChildren(data.summary.kind === 'task' ? tab('changes', 'Changes') : null, view.pictures.length ? tab('pictures', 'Pictures') : null, h('button', { type: 'button', class: 'quiet small cc-pane-close', 'aria-label': 'Close', onclick: () => showPane(null) }, icon('close')));
    paneBody.replaceChildren(...(paneOn === 'pictures' ? picturesPane() : changesPane()));
  }

  function changesPane() {
    const s = data.summary;
    const files = [...view.changes.values()].sort((a, b) => a.path.localeCompare(b.path));
    if (!files.length) return [h('p', { class: 'muted' }, 'Nothing changed yet.')];
    const [plus, minus] = files.reduce(([p, m], f) => [p + f.plus, m + f.minus], [0, 0]);
    return [
      h('div', { class: 'cc-pane-sum' }, h('b', {}, plural(files.length, 'file', 'files')), ' ', h('span', { class: 'cc-plus' }, `+${plus}`), ' ', h('span', { class: 'cc-minus' }, `−${minus}`)),
      h('p', { class: 'muted' }, 'Edit by edit, as the worker made them', s.url ? [', and all together in ', h('a', { href: `${s.url}/files`, target: '_blank', rel: 'noopener' }, 'the pull request')] : null, '.'),
      ...files.map((f) =>
        fold(key(`f${f.path}`), 'cc-file', [h('span', { class: 'cc-target' }, f.path), h('span', { class: 'cc-plus' }, `+${f.plus}`), h('span', { class: 'cc-minus' }, `−${f.minus}`), h('span', { class: 'cc-step' }, plural(f.edits.length, 'edit', 'edits'))], () =>
          f.edits.map((c) => h('div', { class: 'cc-edit' }, h('button', { type: 'button', class: 'link cc-jump', onclick: () => jump(c.i) }, `Step ${c.n}: ${c.step.tool === 'write' ? 'written whole' : `at line ${/ at line (\d+)\./.exec(c.result)?.[1] ?? '?'}`}`), diffBox(c.diff.rows))),
        ),
      ),
    ];
  }

  function picturesPane() {
    return [h('p', { class: 'muted' }, `${plural(view.pictures.length, 'picture', 'pictures')} the worker took, in order.`), h('div', { class: 'cc-gallery' }, ...view.pictures.map((p) => h('button', { type: 'button', class: 'cc-pic', title: p.name, onclick: () => showPicture(0, p) }, h('img', { src: p.url, alt: p.name, loading: 'lazy', decoding: 'async' }), h('span', {}, `#${p.n} ${p.name}`))))];
  }

  // A call in the conversation brought into view and opened, its group too.
  function jump(i) {
    const group = [...log.querySelectorAll('details.cc-group')].find((g) => g.dataset.calls?.split(' ').includes(String(i)));
    if (group) {
      group.open = true;
      group.fill();
    }
    const row = log.querySelector(`details.cc-tool[data-i="${i}"]`);
    if (!row) return;
    row.open = true;
    row.fill();
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.add('cc-flash');
    setTimeout(() => row.classList.remove('cc-flash'), 1600);
  }

  // A picture big, with the others a step away.
  function showPicture(by, p = null) {
    const all = view?.pictures ?? [];
    if (!all.length) return;
    picture = p ? Math.max(0, all.findIndex((x) => x.url === p.url)) : (picture + by + all.length) % all.length;
    const q = all[picture];
    lightImg.src = q.url;
    lightImg.alt = q.name;
    lightCaption.textContent = `${q.name} · step ${q.n} · ${picture + 1} of ${all.length}`;
    if (!light.open) light.showModal();
  }
  light.addEventListener('click', (e) => e.target === light && light.close());
  light.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showPicture(-1);
    if (e.key === 'ArrowRight') showPicture(1);
  });

  // Once the tab is in sight: a session named in the address
  // (#ctb/runs/<id>), or else, on a screen wide enough for it beside the
  // list, a task going on or the newest. A narrow screen starts on the list.
  function opening() {
    fit();
    if (shown || !runs.length || !el.checkVisibility?.()) return;
    const wanted = /^#ctb\/runs\/([\w-]+)$/.exec(location.hash)?.[1];
    const first = wanted ?? (innerWidth > 760 ? (runs.find((r) => !r.endedAt && r.kind === 'task') ?? runs[0]).id : null);
    if (first) open(first);
  }
  new IntersectionObserver((seen) => seen.some((e) => e.isIntersecting) && opening()).observe(el);
  // A link to another session (#ctb/runs/<id>), followed here.
  addEventListener('hashchange', () => {
    const id = /^#ctb\/runs\/([\w-]+)$/.exec(location.hash)?.[1];
    if (id && id !== shown) open(id);
  });

  render();

  return {
    el,
    update(state) {
      runs = state.runs ?? [];
      renderList();
      opening();
    },
    pick,
  };
}
