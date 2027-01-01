// The window of a Catching Sticks machine (shared/sticks.js has its rules):
// ten sticks on two wings over a child with both hands out, the machine's three
// steps under them, and the catching itself. The island says which stick has
// let go; how far it has fallen is this page's own doing, from the moment it
// heard, and a tap near enough to it there is a catch.
import { PHASES } from './shared/arcade.js';
import { BASKET, CAUGHT, DROPPED, FALL_MS, FALLING, HUNG, PER_WING, STICKS, TOP_LEVEL } from './shared/sticks.js';
import { h } from './ui.js';

// The picture, in its own units.
const W = 400;
const H = 300;
const LONG = 54;
const FLOOR = 288;
const laneX = (i) => 29 + i * 38;
const hangY = (i) => 30 + 44 * ((laneX(i) - W / 2) / 171) ** 2;
// How far from a falling stick a tap still catches it: to its side, and over
// or under its ends (a little finger covers more than it aims at).
const SIDE = 30;
const ENDS = 30;
const REST = [{ x: 118, y: 196 }, { x: 282, y: 196 }];
const SHOULDER = [{ x: 168, y: 254 }, { x: 232, y: 254 }];

const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};
const wing = (from, to) => {
  const at = Array.from({ length: to - from + 1 }, (_, k) => `${laneX(from + k)} ${hangY(from + k) - 7}`);
  return svg('path', { d: `M${at.join(' L')}`, class: 'sticks-wing' });
};

export class SticksView {
  constructor(ui, game, els) {
    this.ui = ui;
    this.game = game;
    this.els = els;
    this.was = null;
    // Each stick's fall on this page: when it began, or where a hand of yours
    // has hold of it until the island has said so.
    this.falls = Array.from({ length: STICKS }, () => ({ from: 0, held: null }));
    this.hands = REST.map((r) => ({ ...r, tx: r.x, ty: r.y, until: 0 }));
    this.sticks = this.falls.map((_, i) => svg('rect', { class: 'stick', width: 10, height: LONG, rx: 4, x: -5, y: 0, 'data-i': i }));
    this.arms = SHOULDER.map(() => svg('path', { class: 'sticks-arm' }));
    this.palms = SHOULDER.map(() => svg('circle', { class: 'sticks-palm', r: 13 }));
    const art = svg(
      'svg',
      { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' },
      svg('rect', { class: 'sticks-floor', x: 0, y: FLOOR, width: W, height: H - FLOOR }),
      svg('path', { class: 'sticks-post', d: `M${W / 2} 0 V34` }),
      wing(0, PER_WING - 1),
      wing(PER_WING, STICKS - 1),
      ...this.arms,
      svg('path', { class: 'sticks-shirt', d: 'M150 300 Q150 246 200 244 Q250 246 250 300 Z' }),
      svg('circle', { class: 'sticks-skin', cx: 171, cy: 210, r: 7 }),
      svg('circle', { class: 'sticks-skin', cx: 229, cy: 210, r: 7 }),
      svg('circle', { class: 'sticks-skin', cx: 200, cy: 210, r: 29 }),
      svg('path', { class: 'sticks-hair', d: 'M171 206 Q170 177 200 177 Q230 177 229 206 Q222 192 200 192 Q178 192 171 206 Z' }),
      svg('circle', { class: 'sticks-eye', cx: 190, cy: 209, r: 3.4 }),
      svg('circle', { class: 'sticks-eye', cx: 210, cy: 209, r: 3.4 }),
      svg('path', { class: 'sticks-smile', d: 'M190 219 Q200 230 210 219 Z' }),
      ...this.sticks,
      ...this.palms,
    );
    // A button down the whole of each stick's fall, for a stick to be put up
    // with, and for keyboards and screen readers to catch with.
    this.lanes = this.falls.map((_, i) => h('button', { class: 'stick-lane', type: 'button', 'aria-label': `Stick ${i + 1}`, onclick: (e) => this.lane(i, e) }));
    this.count = h('div', { class: 'sticks-count', hidden: true });
    this.stage = h('div', { class: 'sticks-stage', role: 'group', 'aria-label': 'Catching Sticks' }, art, h('div', { class: 'stick-lanes' }, this.lanes), this.count);
    this.stage.addEventListener('pointerdown', (e) => this.tap(e));
    const step = (cls, onclick) => h('button', { class: `sticks-step ${cls}`, type: 'button', onclick });
    this.power = step('step-power', () => this.send('power'));
    this.basket = step('step-basket', () => this.send('hang', -1));
    this.start = step('step-start', () => this.send('start'));
    this.controls = h('div', { class: 'sticks-steps' }, this.power, this.basket, this.start);
    this.onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^(Digit|Numpad)\d$/.test(e.code)) return;
      this.grab((Number(e.code.at(-1)) + 9) % 10);
    };
    window.addEventListener('keydown', this.onKey);
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.draw(performance.now());
    };
    loop();
  }

  close() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
  }

  get state() {
    return this.game.arcade.get(this.game.arcadeAt?.key) ?? null;
  }

  send(op, i) {
    this.ui.sound.unlock();
    if (op !== 'catch') this.ui.sound.play('ui');
    this.game.arcadeSticks(op, i);
  }

  // How far down the top of stick i is, as it falls.
  fallen(i, now) {
    const s = this.state;
    const t = Math.min(1, (now - this.falls[i].from) / FALL_MS[(s?.l ?? 1) - 1]);
    return hangY(i) + (FLOOR - LONG - hangY(i)) * (0.25 * t + 0.75 * t * t);
  }

  falling(i, now) {
    const s = this.state;
    return s?.h[i] === FALLING && !this.falls[i].held && now - this.falls[i].from < FALL_MS[s.l - 1];
  }

  // A tap on the picture: the nearest stick falling there is caught. One at
  // nothing is a hand that closes on air.
  tap(e) {
    const s = this.state;
    if (!s || PHASES[s.p] !== 'play') return;
    const box = this.stage.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    const now = performance.now();
    let best = -1;
    let near = SIDE;
    for (let i = 0; i < STICKS; i++) {
      if (!this.falling(i, now)) continue;
      const top = this.fallen(i, now);
      const d = Math.abs(x - laneX(i));
      if (d < near && y > top - ENDS && y < top + LONG + ENDS) {
        near = d;
        best = i;
      }
    }
    if (best >= 0) this.grab(best);
    else this.reach(x, y, now);
  }

  lane(i, e) {
    const s = this.state;
    if (!s) return;
    if (PHASES[s.p] === 'hang') this.send('hang', i);
    // (A click with no pointer behind it: Enter, or a screen reader's.)
    else if (e.detail === 0) this.grab(i);
  }

  grab(i) {
    const s = this.state;
    const now = performance.now();
    if (!s || PHASES[s.p] !== 'play' || !this.falling(i, now)) return;
    const y = this.fallen(i, now);
    this.falls[i].held = { y, at: now };
    this.reach(laneX(i), y + LONG / 2, now);
    this.send('catch', i);
  }

  // The nearer hand goes to a place and stays a moment.
  reach(x, y, now) {
    const hand = this.hands[x < W / 2 ? 0 : 1];
    Object.assign(hand, { tx: x, ty: y, until: now + 320 });
  }

  // The island's word of how the game is going.
  render(s) {
    const now = performance.now();
    const was = this.was;
    const phase = s ? PHASES[s.p] : 'off';
    s?.h.forEach((at, i) => {
      const before = was?.h[i] ?? BASKET;
      if (at === before) return;
      const fall = this.falls[i];
      if (at === FALLING) Object.assign(fall, { from: now, held: null });
      else if (at === DROPPED) {
        fall.held = null;
        this.ui.sound.play('clack');
      } else if (at === HUNG) this.ui.sound.play('place', { kind: 'stone' });
      // A friend's catch: it stops where it is on this page too.
      else if (at === CAUGHT && !fall.held) fall.held = { y: this.fallen(i, now), at: now };
    });
    if (phase === 'count' && (was?.p !== s.p || was.t !== s.t)) this.ui.sound.play('tink');
    if (phase === 'play' && was && PHASES[was.p] === 'count') this.ui.sound.play('ding');
    this.was = s;
    const up = s ? s.h.filter((at) => at !== BASKET).length : 0;
    const left = STICKS - up;
    const on = (k) => s && (s.h.slice(k * PER_WING, (k + 1) * PER_WING).filter((at) => at !== BASKET).length);
    const say = {
      off: 'Press the bottom button to turn the magnets on!',
      hang: left ? `Put 5 sticks on each wing: ${on(0)} and ${on(1)} so far` : 'All ready! Press the top button!',
      count: 'Hands out… get ready!',
      play: `Caught ${s?.s} · ${s?.h.filter((at) => at === HUNG || at === FALLING).length} to go`,
      done: !s ? '' : `${s.s === STICKS ? 'All ten!' : `${s.s} of ${STICKS} caught!`}${s.n > s.l ? ' Next time they fall faster!' : s.s === STICKS ? ' You are as fast as lightning!' : ''}`,
    }[phase];
    this.els.status(`Level ${s?.l ?? 1}${s?.l === TOP_LEVEL ? ' ⚡' : ''} · ${say}`);
    this.count.hidden = phase !== 'count';
    this.count.textContent = s?.t || '';
    this.stage.dataset.phase = phase;
    const set = (el, text, can) => {
      if (el.textContent !== text) el.textContent = text;
      el.disabled = !can;
      el.classList.toggle('next', can);
    };
    set(this.power, phase === 'done' ? '① 🟢 Play again' : '① 🟢 Bottom button', phase === 'off' || phase === 'done');
    set(this.basket, `② 🧺 Put a stick up (${left})`, phase === 'hang' && left > 0);
    set(this.start, '③ 🔴 Top button', phase === 'hang' && !left);
    this.lanes.forEach((el, i) => {
      el.disabled = !(phase === 'play' || (phase === 'hang' && s.h[i] === BASKET));
    });
    this.draw(now);
  }

  draw(now) {
    const s = this.state;
    const level = s?.l ?? 1;
    this.sticks.forEach((el, i) => {
      const at = s?.h[i] ?? BASKET;
      const { held, from } = this.falls[i];
      let y = hangY(i);
      let lean = 0;
      let show = at === HUNG ? 1 : 0;
      if (held && (at === FALLING || at === CAUGHT)) {
        // In a hand, and then away.
        y = held.y;
        show = Math.max(0, Math.min(1, (held.at + 520 - now) / 200));
      } else if (at === FALLING || at === DROPPED) {
        y = this.fallen(i, now);
        show = 1;
        // On the floor it tips over.
        const down = Math.min(1, Math.max(0, now - from - FALL_MS[level - 1]) / 180);
        if (down) {
          lean = (i % 2 ? 1 : -1) * 82 * down;
          show = 1 - 0.5 * down;
        }
      }
      el.setAttribute('transform', `translate(${laneX(i)} ${y.toFixed(1)}) rotate(${lean.toFixed(1)} 0 ${LONG})`);
      el.setAttribute('opacity', show.toFixed(2));
      el.classList.toggle('held', Boolean(held) && (at === FALLING || at === CAUGHT));
    });
    this.hands.forEach((hand, k) => {
      const to = now < hand.until ? { x: hand.tx, y: hand.ty } : REST[k];
      hand.x += (to.x - hand.x) * 0.4;
      hand.y += (to.y - hand.y) * 0.4;
      const a = SHOULDER[k];
      const side = k ? 1 : -1;
      // (The elbow hangs a little out and down.)
      this.arms[k].setAttribute('d', `M${a.x} ${a.y} Q${((a.x + hand.x) / 2 + side * 8).toFixed(1)} ${((a.y + hand.y) / 2 + 22).toFixed(1)} ${hand.x.toFixed(1)} ${hand.y.toFixed(1)}`);
      this.palms[k].setAttribute('cx', hand.x.toFixed(1));
      this.palms[k].setAttribute('cy', hand.y.toFixed(1));
    });
  }
}
