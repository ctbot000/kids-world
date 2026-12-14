// The four lanes the notes come down on Melody Isle (gig-game.js), drawn
// over the stage (render/gig/): a road of light going off into the
// distance, the notes sliding down it to the line at the bottom, where each
// is played — with what came of it (PERFECT, GREAT, GOOD or MISS), the
// combo, the music meter and its line, the countdown, and on a touch screen
// four big pads to play them with. Plus the bits of the game that are not
// notes: ▶ to start the next song, how the last one went, and a button for
// the treasure chests on the stage.
//
// All drawn on a canvas of its own, over the picture and under the rest of
// the game's screen; nothing here keeps time, nor judges: it draws what it
// is given (draw).

// A tiny element builder (as ui.js h).
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'hidden') el.hidden = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

export const LANE_COLORS = ['#ff5d8f', '#ffc53d', '#3ddc97', '#4cc9f0'];
export const LANE_GLYPHS = ['←', '↓', '↑', '→'];
export const LANE_KEYS = ['D', 'F', 'J', 'K'];
const GRADE_TEXT = ['PERFECT', 'GREAT', 'GOOD', 'MISS'];
const GRADE_COLORS = ['#ffe45e', '#7cf29c', '#7cc8ff', '#ff6b6b'];
// How far off the road goes: the nearer end this much bigger than the far.
const DEPTH = 1.25;

export class Lanes {
  // onPad(lane, down, timeStamp): a pad pressed or let go; onGo: ▶ pressed;
  // onChest: the chest button pressed.
  constructor({ onPad, onGo, onChest }) {
    this.onPad = onPad;
    this.onGo = onGo;
    this.onChest = onChest;
    this.canvas = h('canvas', { class: 'gig-lanes', 'aria-hidden': 'true' });
    this.ctx = this.canvas.getContext('2d');
    const world = document.getElementById('world');
    world?.after(this.canvas);
    if (!world) document.body.prepend(this.canvas);
    // ▶ and how it went: buttons and words, over the road.
    this.goBtn = h('button', { class: 'gig-go', type: 'button' }, '▶');
    this.goBtn.addEventListener('click', () => this.onGo?.());
    this.goText = h('div', { class: 'gig-go-text' });
    this.result = h('div', { class: 'gig-result', role: 'status' });
    this.chestBtn = h('button', { class: 'gig-chest', type: 'button' });
    this.chestBtn.addEventListener('click', () => this.onChest?.());
    this.chestHave = h('span', { class: 'gig-keys muted' });
    this.chestRow = h('div', { class: 'gig-chest-row', hidden: true }, this.chestBtn, this.chestHave);
    this.panel = h('div', { class: 'gig-panel', hidden: true }, this.result, h('div', { class: 'gig-go-row' }, this.goBtn, this.goText), this.chestRow);
    this.shown = { go: false, result: false, chest: false };
    this.ui = h('div', { class: 'gig-ui' }, this.panel);
    document.body.append(this.ui);
    // The pads, for fingers: one for each lane.
    this.pads = h(
      'div',
      { class: 'gig-pads', 'aria-label': 'Note pads' },
      ...LANE_COLORS.map((c, i) => h('button', { class: 'gig-pad', type: 'button', style: `--pad: ${c}`, 'data-lane': String(i), 'aria-label': `Lane ${i + 1}` }, h('span', {}, LANE_GLYPHS[i]))),
    );
    this.touches = new Map();
    const pad = (e, down) => {
      const el = e.target.closest?.('.gig-pad');
      if (down && !el) return;
      e.preventDefault();
      const lane = down ? Number(el.dataset.lane) : this.touches.get(e.pointerId);
      if (!Number.isInteger(lane)) return;
      if (down) {
        this.touches.set(e.pointerId, lane);
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // (Not every browser lets a finger be kept.)
        }
      } else this.touches.delete(e.pointerId);
      this.onPad?.(lane, down, e.timeStamp);
    };
    this.pads.addEventListener('pointerdown', (e) => pad(e, true));
    this.pads.addEventListener('pointerup', (e) => pad(e, false));
    this.pads.addEventListener('pointercancel', (e) => pad(e, false));
    this.pads.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.append(this.pads);
    document.body.classList.add('gig');
    // What came of the notes lately: { grade, lane, at (ms, performance) }.
    this.pops = [];
    this.sparks = [];
    this.flash = [0, 0, 0, 0];
    this.size();
  }

  dispose() {
    document.body.classList.remove('gig', 'gig-playing');
    this.canvas.remove();
    this.ui.remove();
    this.pads.remove();
  }

  size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    if (this.w === w && this.h === hgt && this.dpr === dpr) return;
    Object.assign(this, { w, h: hgt, dpr });
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hgt * dpr);
  }

  // Where the road is on the screen: { cx, hy (the line), ty (the far end),
  // bw (how wide at the line), touch }.
  layout(touch) {
    const { w, h: H } = this;
    const portrait = H > w * 1.1;
    const pad = touch ? Math.min(H * 0.22, 170) : 0;
    this.pads.style.height = `${pad}px`;
    // (On a touch screen your HP shows between the pads and the line:
    // style.css, body.gig.touch #bottom.)
    const hy = H - pad - (touch ? 60 : Math.max(86, H * 0.13));
    const ty = Math.max(touch ? 96 : 110, H * 0.17);
    const bw = Math.min(w * (portrait ? 0.94 : 0.44), 560, (hy - ty) * 1.35);
    return { cx: w / 2, hy, ty, bw, touch, portrait };
  }

  // Where a note dt ms off the line is, at that much look-ahead: f (0 at the
  // line, 1 at the far end) and k (how big, 1 at the line).
  depth(dt, look) {
    const z = Math.max(-0.2, dt / look);
    const k = DEPTH / (DEPTH + Math.max(0, z));
    const f = (1 - DEPTH / (DEPTH + z)) / (1 - DEPTH / (DEPTH + 1));
    return { f, k };
  }

  // A note judged, for its PERFECT (or MISS) to pop up.
  judged(grade, lane, now = performance.now()) {
    this.pops.push({ grade, lane, at: now });
    if (this.pops.length > 6) this.pops.shift();
    if (grade < 3) {
      this.flash[lane] = now;
      for (let i = 0; i < (grade === 0 ? 10 : 6); i++) this.sparks.push({ lane, at: now, a: Math.random() * Math.PI * 2, v: 60 + Math.random() * 140, c: grade === 0 ? '#fff5b0' : LANE_COLORS[lane] });
      if (this.sparks.length > 80) this.sparks.splice(0, this.sparks.length - 80);
    }
  }

  // The panel: ▶ for the next song (go: { label, left (s), can }) and how
  // the last went (result: nodes), or neither.
  showPanel(go, result) {
    Object.assign(this.shown, { go: Boolean(go), result: Boolean(result) });
    this.panel.hidden = !(this.shown.go || this.shown.result || this.shown.chest);
    this.result.replaceChildren(...(result ?? []));
    this.result.hidden = !result;
    this.goBtn.hidden = !go?.can;
    this.goBtn.parentElement.hidden = !go;
    this.goText.replaceChildren(...(go ? [go.label] : []));
  }

  // The treasure chests' button (chest: { label, have, can, gold }), or none.
  showChest(chest) {
    this.shown.chest = Boolean(chest);
    this.panel.hidden = !(this.shown.go || this.shown.result || this.shown.chest);
    this.chestRow.hidden = !chest;
    if (!chest) return;
    this.chestBtn.textContent = chest.label;
    this.chestBtn.disabled = !chest.can;
    this.chestBtn.classList.toggle('gold', Boolean(chest.gold));
    this.chestHave.textContent = chest.have;
  }

  // ------------------------------------------------ each frame

  // s: { t (ms into the song; null with none on), chart, tally, look (ms a
  // note is on the road), lanes (which are held down), beats, count (the
  // countdown: a word, or null), meter, goal, title, phase ('listen',
  // 'play' or null), trick, hearts ([n, max] or null), boss (name), dizzy,
  // touch, friends ([name, percent]...), mirror }.
  draw(s) {
    this.size();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.pads.hidden = !s.touch;
    // (While a song plays: style.css dims what would hide notes.)
    const playing = s.t !== null;
    if (playing !== this.playing) document.body.classList.toggle('gig-playing', (this.playing = playing));
    const L = this.layout(s.touch);
    const now = performance.now();
    let shake = 0;
    if (s.trick === 'shake' && s.t !== null && s.beatPhase !== undefined) shake = Math.sin(now / 36) * 6 * (1 - s.beatPhase);
    ctx.save();
    ctx.translate(shake, Math.abs(shake) * 0.4);
    this.road(ctx, L, s, now);
    if (s.chart && s.t !== null) this.notes(ctx, L, s, now);
    this.line(ctx, L, s, now);
    this.popUps(ctx, L, now);
    ctx.restore();
    this.top(ctx, L, s, now);
    if (s.count) this.big(ctx, L, s.count, now);
    if (s.banner) this.banner(ctx, L, s.banner, now);
  }

  road(ctx, L, s, now) {
    const { cx, hy, ty, bw } = L;
    const tw = bw * (DEPTH / (DEPTH + 1));
    const below = 26;
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2 - 6, hy + below);
    ctx.lineTo(cx - tw / 2, ty);
    ctx.lineTo(cx + tw / 2, ty);
    ctx.lineTo(cx + bw / 2 + 6, hy + below);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, ty, 0, hy + below);
    // (See-through far off, so the boss shows through it.)
    g.addColorStop(0, 'rgba(10,8,30,0.02)');
    g.addColorStop(0.45, 'rgba(14,10,40,0.2)');
    g.addColorStop(0.8, 'rgba(14,10,40,0.5)');
    g.addColorStop(1, 'rgba(14,10,40,0.72)');
    ctx.fillStyle = g;
    ctx.fill();
    // Each lane, lit up while it is held.
    for (let i = 0; i < 4; i++) {
      const x0 = (f) => cx + (i - 2) * ((bw + (tw - bw) * f) / 4);
      const x1 = (f) => cx + (i - 1) * ((bw + (tw - bw) * f) / 4);
      const lit = s.lanes?.[i] ? 0.22 : 0;
      const fade = Math.max(0, 1 - (now - this.flash[i]) / 220) * 0.25;
      if (lit + fade > 0) {
        const lg = ctx.createLinearGradient(0, ty, 0, hy);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(1, hexA(LANE_COLORS[i], lit + fade));
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(x0(0), hy);
        ctx.lineTo(x0(1), ty);
        ctx.lineTo(x1(1), ty);
        ctx.lineTo(x1(0), hy);
        ctx.closePath();
        ctx.fill();
      }
    }
    // The lines between the lanes.
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.strokeStyle = i === 0 || i === 4 ? 'rgba(180,160,255,0.55)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(cx + (i - 2) * (bw / 4), hy + below);
      ctx.lineTo(cx + (i - 2) * (tw / 4), ty);
      ctx.stroke();
    }
    // The beats going by, a bar's first the brightest.
    if (s.beats && s.t !== null) {
      for (const b of s.beats) {
        const dt = b.t - s.t;
        if (dt < -50) continue;
        if (dt > s.look) break;
        const { f } = this.depth(dt, s.look);
        if (f > 1) continue;
        const y = hy - (hy - ty) * f;
        const half = (bw + (tw - bw) * f) / 2;
        ctx.strokeStyle = b.down ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.09)';
        ctx.lineWidth = b.down ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx - half, y);
        ctx.lineTo(cx + half, y);
        ctx.stroke();
      }
    }
  }

  notes(ctx, L, s, now) {
    const { cx, hy, ty, bw } = L;
    const tw = bw * (DEPTH / (DEPTH + 1));
    const notes = s.chart.notes;
    const t = s.t;
    // (The first that might still show: a held one's tail lasts.)
    let lo = 0;
    let hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].t < t - 4000) lo = mid + 1;
      else hi = mid;
    }
    const laneX = (lane, f) => cx + (lane - 1.5) * ((bw + (tw - bw) * f) / 4);
    const dark = s.trick === 'dark';
    const drawn = [];
    for (let i = lo; i < notes.length; i++) {
      const n = notes[i];
      const dt = n.t - t;
      if (dt > s.look) break;
      const end = n.hold ? n.t + n.hold - t : dt;
      const state = s.noteState?.(i) ?? 0;
      // (Gone once played, or a moment after it went by.)
      if (state === 1 && !n.hold) continue;
      if (end < -160) continue;
      if (state === 2 && end < 0) continue;
      drawn.push([i, n, dt, end, state]);
    }
    // Far ones first, so near ones are on top.
    for (let k = drawn.length - 1; k >= 0; k--) {
      const [, n, dt, end, state] = drawn[k];
      const lane = n.lane;
      const head = this.depth(Math.max(state === 1 ? 0 : -160, dt), s.look);
      const tail = this.depth(Math.max(0, end), s.look);
      let alpha = n.ghost ? 0.5 : 1;
      if (dark && !n.ghost) alpha *= Math.max(0, Math.min(1, 1.6 - head.f * 3.2));
      if (state === 2) alpha *= 0.35;
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      const lw = (bw / 4) * head.k;
      // A held note's tail, from its head up to its end.
      if (n.hold && end > 0) {
        const yh = hy - (hy - ty) * Math.max(0, head.f);
        const ye = hy - (hy - ty) * Math.min(1, tail.f);
        const held = state === 1;
        const wid = (bw / 4) * 0.36;
        ctx.fillStyle = held ? hexA(LANE_COLORS[lane], 0.95) : hexA(LANE_COLORS[lane], n.ghost ? 0.25 : 0.55);
        ctx.beginPath();
        ctx.moveTo(laneX(lane, Math.max(0, head.f)) - (wid * head.k) / 2, yh);
        ctx.lineTo(laneX(lane, Math.min(1, tail.f)) - (wid * tail.k) / 2, ye);
        ctx.lineTo(laneX(lane, Math.min(1, tail.f)) + (wid * tail.k) / 2, ye);
        ctx.lineTo(laneX(lane, Math.max(0, head.f)) + (wid * head.k) / 2, yh);
        ctx.closePath();
        ctx.fill();
        if (held) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(laneX(lane, 0) - wid * 0.15, ye, wid * 0.3, yh - ye);
        }
      }
      if (state === 1) continue;
      const y = hy - (hy - ty) * head.f;
      const x = laneX(lane, head.f);
      this.gem(ctx, x, y, lw * 0.82, lw * 0.36, lane, n.ghost);
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;
  }

  gem(ctx, x, y, w, hgt, lane, ghost) {
    const c = LANE_COLORS[lane];
    const r = hgt / 2;
    ctx.beginPath();
    roundRect(ctx, x - w / 2, y - hgt / 2, w, hgt, r);
    if (ghost) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#d9c4ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(160,120,255,0.18)';
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, y - hgt / 2, 0, y + hgt / 2);
      g.addColorStop(0, lighten(c, 0.45));
      g.addColorStop(0.5, c);
      g.addColorStop(1, darken(c, 0.25));
      ctx.fillStyle = g;
      ctx.shadowColor = c;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, hgt * 0.08);
      ctx.stroke();
    }
    if (hgt > 9) {
      ctx.fillStyle = ghost ? '#e8dcff' : 'rgba(30,20,60,0.85)';
      ctx.font = `900 ${Math.round(hgt * 0.78)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(LANE_GLYPHS[lane], x, y + hgt * 0.04);
    }
  }

  line(ctx, L, s, now) {
    const { cx, hy, bw } = L;
    const lw = bw / 4;
    const g = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - bw / 2, hy - 1.5, bw, 3);
    for (let i = 0; i < 4; i++) {
      const x = cx + (i - 1.5) * lw;
      const down = s.lanes?.[i];
      const fl = Math.max(0, 1 - (now - this.flash[i]) / 180);
      const w = lw * 0.86 * (down ? 0.94 : 1) * (1 + fl * 0.08);
      const hgt = lw * 0.38;
      ctx.beginPath();
      roundRect(ctx, x - w / 2, hy - hgt / 2, w, hgt, hgt / 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = down || fl > 0 ? '#ffffff' : hexA(LANE_COLORS[i], 0.85);
      ctx.fillStyle = down ? hexA(LANE_COLORS[i], 0.55) : fl > 0 ? hexA(LANE_COLORS[i], 0.5 * fl) : 'rgba(0,0,0,0.25)';
      ctx.fill();
      ctx.stroke();
      if (!s.touch) {
        // (Outlined, to be read even in a beam of the stage's lights.)
        const label = `${LANE_KEYS[i]} · ${LANE_GLYPHS[i]}`;
        ctx.font = `800 ${Math.round(Math.max(11, lw * 0.16))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20,14,40,0.7)';
        ctx.strokeText(label, x, hy + hgt / 2 + 6);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(label, x, hy + hgt / 2 + 6);
      }
    }
    // Sparks out of a note got right.
    for (const p of this.sparks) {
      const age = (now - p.at) / 1000;
      if (age > 0.45) continue;
      const x = cx + (p.lane - 1.5) * lw + Math.cos(p.a) * p.v * age;
      const y = hy + Math.sin(p.a) * p.v * age - 120 * age + 300 * age * age;
      ctx.globalAlpha = 1 - age / 0.45;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.sparks = this.sparks.filter((p) => now - p.at < 450);
  }

  popUps(ctx, L, now) {
    const { cx, hy, ty } = L;
    const last = this.pops.at(-1);
    if (!last) return;
    const age = now - last.at;
    if (age > 520) return;
    const y = hy - (hy - ty) * 0.2;
    const k = age < 80 ? 0.7 + (age / 80) * 0.45 : 1.15 - Math.min(0.15, (age - 80) / 600);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 300) / 220);
    ctx.font = `900 ${Math.round(Math.min(44, L.bw * 0.09) * k)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,10,50,0.85)';
    ctx.strokeText(GRADE_TEXT[last.grade], cx, y);
    ctx.fillStyle = GRADE_COLORS[last.grade];
    ctx.fillText(GRADE_TEXT[last.grade], cx, y);
    ctx.globalAlpha = 1;
  }

  top(ctx, L, s, now) {
    const { cx, hy, ty, bw } = L;
    // The combo, big and faint in the middle of the road.
    if (s.combo >= 3 && s.t !== null) {
      const y = hy - (hy - ty) * 0.48;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(Math.min(64, bw * 0.13))}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillText(String(s.combo), cx, y);
      ctx.font = `800 ${Math.round(Math.min(16, bw * 0.035))}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText('COMBO', cx, y + Math.min(40, bw * 0.08));
    }
    // The title, the meter with its line, and how far through the song.
    const mw = Math.min(L.bw * 0.95, 420);
    const my = ty - 22;
    // (Not on a short screen on its side, where it would run under the
    // buttons along the top: the song's name shows as it is called, and after.)
    if (s.title && (L.portrait || this.h >= 520)) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = `800 ${L.portrait ? 14 : 16}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,10,50,0.7)';
      ctx.strokeText(s.title, cx, my - 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(s.title, cx, my - 12);
    }
    if (s.meter !== null && s.meter !== undefined) {
      const x0 = cx - mw / 2;
      ctx.fillStyle = 'rgba(20,10,50,0.65)';
      ctx.beginPath();
      roundRect(ctx, x0 - 3, my - 3, mw + 6, 16, 8);
      ctx.fill();
      const past = s.meter >= s.goal;
      const g = ctx.createLinearGradient(x0, 0, x0 + mw, 0);
      g.addColorStop(0, past ? '#ffd23f' : '#7b5cff');
      g.addColorStop(1, past ? '#fff29a' : '#4cc9f0');
      ctx.fillStyle = g;
      ctx.beginPath();
      roundRect(ctx, x0, my, Math.max(10, mw * Math.min(1, s.meter)), 10, 5);
      ctx.fill();
      // Its line, with a star.
      const gx = x0 + mw * s.goal;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 1.5, my - 5, 3, 20);
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('⭐', gx, my - 4);
      // How far through the song.
      if (s.progress !== null && s.progress !== undefined) {
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x0, my + 15, mw, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(x0, my + 15, mw * Math.max(0, Math.min(1, s.progress)), 3);
      }
    }
    // The boss's hearts.
    if (s.hearts) {
      const [n, max] = s.hearts;
      const size = L.portrait ? 13 : 16;
      ctx.font = `${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const row = `${s.boss ?? ''} ${'❤️'.repeat(Math.max(0, n))}${'🖤'.repeat(Math.max(0, max - n))}`;
      ctx.fillText(row, cx, my + 34);
    }
    // Friends, and how they are doing.
    if (s.friends?.length) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const x = Math.min(this.w - 150, cx + bw / 2 + 24);
      if (x > cx + bw / 2 + 10) {
        s.friends.slice(0, 6).forEach(([name, pct], i) => {
          ctx.fillStyle = 'rgba(20,10,50,0.55)';
          ctx.fillRect(x - 4, ty + i * 20 - 2, 140, 17);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(`${name.slice(0, 12)} ${pct}%`, x, ty + i * 20);
        });
      }
    }
  }

  // A big word in the middle (the countdown).
  big(ctx, L, word, now) {
    const { cx, hy, ty, bw } = L;
    const y = hy - (hy - ty) * 0.42;
    const k = 1 + 0.15 * Math.sin(now / 90);
    ctx.font = `900 ${Math.round(Math.min(96, bw * 0.2) * k)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(20,10,50,0.8)';
    ctx.strokeText(word, cx, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(word, cx, y);
  }

  // A word across the road: Listen!, Your turn!, out of HP.
  banner(ctx, L, { text, color = '#ffffff' }, now) {
    const { cx, hy, ty, bw } = L;
    const y = hy - (hy - ty) * 0.68;
    ctx.font = `900 ${Math.round(Math.min(34, bw * 0.07))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,10,50,0.85)';
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now / 160);
    ctx.strokeText(text, cx, y);
    ctx.fillStyle = color;
    ctx.fillText(text, cx, y);
    ctx.globalAlpha = 1;
  }
}

function roundRect(ctx, x, y, w, hgt, r) {
  const rr = Math.max(0, Math.min(r, w / 2, hgt / 2));
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, rr);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, rr);
  ctx.arcTo(x, y + hgt, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexA = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
const lighten = (hex, k) => `rgb(${rgb(hex).map((v) => Math.round(v + (255 - v) * k)).join(',')})`;
const darken = (hex, k) => `rgb(${rgb(hex).map((v) => Math.round(v * (1 - k))).join(',')})`;
