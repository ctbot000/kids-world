// The window of a Catching Sticks machine (shared/sticks.js has its rules):
// the machine itself all over the screen, as real as can be, with you in its
// ring (render/sticks/stage.js draws it), and over that how it is going and
// the machine's three steps. The island says which stick has let go; how far
// it has fallen is this page's own doing, from the moment it heard, and a tap
// near enough to it there is a catch.
import { PHASES } from './shared/arcade.js';
import { BASKET, CAUGHT, DROPPED, FALL_MS, FALLING, HUNG, PER_WING, STICKS, TOP_LEVEL } from './shared/sticks.js';
import { h } from './ui.js';

// How far from a falling stick a tap still catches it, in pixels (or so much
// of the picture's width, if that is more): to its side, over its upper end
// and under its lower one, where a hand can wait for it (and a little finger
// covers more than it aims at).
const SIDE = 34;
const SIDE_OF = 0.055;
const OVER = 40;
const UNDER = 110;
// How near a tap must be to something else of the machine's to press it.
const NEAR = 42;

const gently = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
const limit = (x, a, b) => Math.min(b, Math.max(a, x));

export class SticksView {
  constructor(ui, game, els) {
    this.ui = ui;
    this.game = game;
    this.els = els;
    this.was = null;
    // The machine as it is drawn, once it is there.
    this.show = null;
    // Each stick's fall on this page: when it began, and whether a hand of
    // yours has gone for it.
    this.falls = Array.from({ length: STICKS }, () => ({ from: 0, held: false }));
    // A button down the whole of each stick's fall, for a stick to be put up
    // with, and for keyboards and screen readers to catch with.
    this.lanes = this.falls.map((_, i) => h('button', { class: 'stick-lane', type: 'button', 'aria-label': `Stick ${i + 1}`, onclick: (e) => this.lane(i, e) }));
    this.count = h('div', { class: 'sticks-count', hidden: true });
    const step = (cls, onclick) => h('button', { class: `sticks-step ${cls}`, type: 'button', onclick });
    this.power = step('step-power', () => this.press('power'));
    this.basket = step('step-basket', () => this.send('hang', -1));
    this.start = step('step-start', () => this.press('start'));
    this.foot = h('div', { class: 'sticks-foot' }, h('div', { class: 'sticks-steps' }, this.power, this.basket, this.start));
    this.stage = h('div', { class: 'sticks-stage', role: 'group', 'aria-label': 'Catching Sticks' }, h('div', { class: 'sticks-veil' }, 'Getting the machine ready…'), h('div', { class: 'stick-lanes' }, this.lanes), this.count, this.foot);
    this.stage.addEventListener('pointerdown', (e) => this.tap(e));
    this.onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^(Digit|Numpad)\d$/.test(e.code)) return;
      this.grab((Number(e.code.at(-1)) + 9) % 10);
    };
    window.addEventListener('keydown', this.onKey);
    this.onSize = () => this.arrange();
    window.addEventListener('resize', this.onSize);
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      if (this.show?.moved) this.putLanes();
    };
    loop();
    this.open();
  }

  // The machine made, and drawn in the island's place from then on.
  async open() {
    const { renderer } = this.game;
    try {
      const { SticksStage } = await import('./render/sticks/stage.js');
      if (this.closed) return;
      this.made = new SticksStage(renderer, { look: this.look(this.game.pid), still: gently(), landed: () => this.ui.sound.play('clack') });
      await this.made.load();
    } catch (err) {
      if (this.closed) return;
      console.error(err);
      this.ui.closeModal();
      this.ui.toast('🙌', 'The machine could not be got ready. Try it again!');
      return;
    }
    if (this.closed) return;
    this.show = this.made;
    const s = this.state;
    this.show.set(this.falls.map((_, i) => (s?.h[i] === HUNG ? 'hung' : '')));
    // (Any in the air just now are on their way down here too.)
    const now = performance.now();
    this.falls.forEach(({ from }, i) => {
      if (this.falling(i, now)) this.show.drop(i, FALL_MS[s.l - 1] / 1000, (now - from) / 1000);
    });
    this.arrange();
    this.follow(s, s);
    renderer.setStage(this.show);
    this.stage.classList.add('ready');
  }

  close() {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onSize);
    if (this.show) this.game.renderer.setStage(null);
    this.made?.dispose();
    this.show = null;
  }

  get state() {
    return this.game.arcade.get(this.game.arcadeAt?.key) ?? null;
  }

  get ready() {
    return Boolean(this.show);
  }

  look(pid) {
    return this.game.players.get(pid)?.look ?? this.game.profile.shownLook;
  }

  send(op, i) {
    this.ui.sound.unlock();
    if (op !== 'catch') this.ui.sound.play('ui');
    this.game.arcadeSticks(op, i);
  }

  // One of the machine's own two buttons.
  press(name) {
    this.show?.press(name);
    this.send(name);
  }

  falling(i, now) {
    const s = this.state;
    return s?.h[i] === FALLING && !this.falls[i].held && now - this.falls[i].from < FALL_MS[s.l - 1];
  }

  // ------------------------------------------------- where things are

  // Places on the picture are from 0 to 1 across and down it; these are in
  // the window's pixels.
  px({ x, y }) {
    const box = this.stage.getBoundingClientRect();
    return { x: box.left + x * box.width, y: box.top + y * box.height };
  }

  // Where the middle of stick i is now.
  where(i) {
    const [a, b] = this.show.at(i).map((p) => this.px(p));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  // The picture goes where neither the words over it nor the buttons lie
  // (gliding there, if glide).
  arrange(glide = false) {
    if (!this.show) return;
    const box = this.stage.getBoundingClientRect();
    const top = this.stage.querySelector('.sticks-top').getBoundingClientRect();
    const steps = this.foot.querySelector('.sticks-steps').getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (px) => (px - box.left) / box.width;
    const y = (px) => (px - box.top) / box.height;
    // (On a low, wide screen they stand at its two sides.)
    if (steps.left > box.left + box.width / 2) {
      const [l, r] = [x(top.right) + 0.01, x(steps.left) - 0.01];
      this.show.setFree({ l, r, t: 0.04, b: 0.97 }, { l, r, t: 0.04, b: 0.99 }, glide);
      return;
    }
    // (As high as the words over it ever get, for it not to move with them,
    // and under who is there, if you are not by yourself.)
    const row = this.stage.querySelector('.arcade-players').offsetHeight;
    const t = limit(y(box.top + 92 + (row && row + 6)), 0, 0.36);
    const b = limit(y(steps.top) - 0.015, 0.6, 1);
    this.show.setFree({ l: 0.04, r: 0.96, t, b }, { l: 0.04, r: 0.96, t, b: 0.985 }, glide);
  }

  // A lane to each stick's place, down to the ring, as wide as half way to
  // the next on either side.
  putLanes() {
    this.show.moved = false;
    const at = this.lanes.map((_, i) => this.show.place(i));
    const order = at.map((_, i) => i).sort((a, b) => at[a][0].x - at[b][0].x);
    order.forEach((i, k) => {
      const mid = (j) => (at[i][0].x + at[j][0].x) / 2;
      const [before, after] = [order[k - 1], order[k + 1]];
      const half = Math.min(0.06, Math.abs(at[i][0].x - at[before ?? after][0].x) / 2);
      const l = before === undefined ? at[i][0].x - half : mid(before);
      const r = after === undefined ? at[i][0].x + half : mid(after);
      const { style } = this.lanes[i];
      const [hi, end, lo] = at[i];
      style.left = `${(l * 100).toFixed(2)}%`;
      style.width = `${((r - l) * 100).toFixed(2)}%`;
      style.top = `${(hi.y * 100).toFixed(2)}%`;
      style.height = `${((lo.y - hi.y) * 100).toFixed(2)}%`;
      style.setProperty('--long', `${(((end.y - hi.y) / (lo.y - hi.y)) * 100).toFixed(1)}%`);
    });
  }

  // ------------------------------------------------- what you do

  // A tap on the picture: the nearest stick falling there is caught. One at
  // nothing is a hand that closes on air.
  tap(e) {
    const s = this.state;
    if (!s || !this.show || e.target.closest?.('.sticks-top, .sticks-foot')) return;
    const phase = PHASES[s.p];
    const [x, y] = [e.clientX, e.clientY];
    if (phase !== 'play') {
      this.touch(x, y, phase);
      return;
    }
    const now = performance.now();
    const side = Math.max(SIDE, this.stage.clientWidth * SIDE_OF);
    let best = -1;
    let near = side;
    for (let i = 0; i < STICKS; i++) {
      if (!this.falling(i, now)) continue;
      const [a, b] = this.show.at(i).map((p) => this.px(p));
      const d = Math.abs(x - (a.x + b.x) / 2);
      if (d < near && y > a.y - OVER && y < b.y + UNDER) {
        near = d;
        best = i;
      }
    }
    if (best >= 0) this.grab(best);
    else this.miss(x, y);
  }

  // The machine's own buttons and its basket can be pressed where they are.
  touch(x, y, phase) {
    for (const [name, el, go] of [['start', this.start, () => this.press('start')], ['power', this.power, () => this.press('power')], ['basket', this.basket, () => this.send('hang', -1)]]) {
      const p = this.px(this.show.thing(name));
      if (!el.disabled && Math.hypot(p.x - x, p.y - y) < NEAR && (name !== 'basket' || phase === 'hang')) {
        go();
        return;
      }
    }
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
    if (!s || PHASES[s.p] !== 'play' || !this.falling(i, performance.now())) return;
    this.falls[i].held = true;
    this.show?.grab(i);
    this.send('catch', i);
  }

  // By the place nearest to the tap, as high as it was.
  miss(x, y) {
    const places = this.lanes.map((_, i) => this.show.place(i).map((p) => this.px(p)));
    let best = 0;
    places.forEach(([p], i) => {
      if (Math.abs(p.x - x) < Math.abs(places[best][0].x - x)) best = i;
    });
    const [hi, , lo] = places[best];
    this.show.miss(best, 2.2 - 2.14 * limit((y - hi.y) / (lo.y - hi.y), 0, 1));
  }

  // ------------------------------------------------- what the island says

  // Someone at the machine caught one.
  caught(i, by) {
    if (by !== this.game.pid) this.show?.grab(i, by);
  }

  // The machine as it is drawn, after the game as it is now.
  follow(s, was) {
    const { show } = this;
    if (!show) return;
    const phase = s ? PHASES[s.p] : 'off';
    if (s && was && s !== was) {
      if (was.h.some((at) => at !== BASKET) && s.h.every((at) => at === BASKET)) show.reset();
      s.h.forEach((at, i) => {
        if (at === was.h[i]) return;
        if (at === HUNG) show.hang(i);
        else if (at === FALLING) show.drop(i, FALL_MS[s.l - 1] / 1000);
        else if (at === CAUGHT) show.grab(i);
        else if (at === DROPPED) show.slip(i);
      });
    }
    show.setPhase(phase, s?.s >= 7);
    show.count = String(phase === 'count' ? s.t : (s?.s ?? 0)).padStart(2, '0');
    show.nextButton = phase === 'off' || phase === 'done' ? 'power' : phase === 'hang' && s.h.every((at) => at === HUNG) ? 'start' : null;
    const others = (s?.ps ?? []).map(([pid]) => pid).filter((pid) => pid !== this.game.pid && this.game.players.has(pid));
    show.setFriends(others.map((pid) => [pid, this.look(pid)]));
  }

  // The island's word of how the game is going.
  render(s) {
    const now = performance.now();
    const was = this.was;
    const phase = s ? PHASES[s.p] : 'off';
    s?.h.forEach((at, i) => {
      if (at === (was?.h[i] ?? BASKET)) return;
      if (at === FALLING) Object.assign(this.falls[i], { from: now, held: false });
      else if (at === HUNG) this.ui.sound.play('place', { kind: 'stone' });
    });
    if (phase === 'count' && (was?.p !== s.p || was.t !== s.t)) this.ui.sound.play('tink');
    if (phase === 'play' && was && PHASES[was.p] === 'count') this.ui.sound.play('ding');
    this.follow(s, was);
    this.was = s;
    if (s?.ps.length !== was?.ps.length) this.arrange(true);
    const up = s ? s.h.filter((at) => at !== BASKET).length : 0;
    const left = STICKS - up;
    const on = (k) => s && (s.h.slice(k * PER_WING, (k + 1) * PER_WING).filter((at) => at !== BASKET).length);
    const say = {
      off: 'Press the bottom button to turn the magnets on!',
      hang: left ? `Put 5 sticks on each side: ${on(0)} and ${on(1)} so far` : 'All ready! Press the top button!',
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
  }
}
