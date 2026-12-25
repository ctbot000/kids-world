// 🎅 Santa Claus as you see him (shared/santa.js): flying in over the sea in his
// sleigh, sparkles behind it and sleigh bells ringing, once round the island
// letting presents down on little parachutes (loot-view.js), and landing; then
// hopping down to stand beside it, turned to whoever comes up to him, talking
// out loud (boss-voice.js shows and speaks it as it does a boss's lines), a
// present in his hands for each of you, which opens by itself in front of you,
// a toy hopping out of it, and now and then a special brick or a dreamcatcher
// after it (shared/special.js) (or, once, something else altogether:
// santa-special.js); and up and away again at the end.
//
// The island only says where he stops and how far into his visit he is: where
// everything is at any moment comes from that (Flight), by this page's clock.
import * as THREE from '../vendor/three.module.js';
import { sayingTime, talkLevel } from './boss-voice.js';
import { compass } from './minimap.js';
import { voiceUrl } from './shared/boss-lines.js';
import { TOYS } from './shared/gashapon.js';
import { XP_FOR } from './shared/levels.js';
import { aPiece, giftPiece, pieceInfo } from './shared/special.js';
import { CHATS, Flight, GIFT_COINS, giftToy, HOP_DOWN, nearTeam, SANTA, SANTA_REACH, SANTA_SAYS, SAY_BYE, TEAM, unpackVisit } from './shared/santa.js';
import { ANIM } from './render/avatar.js';
import { giftModel, SantaModel } from './render/santa-model.js';
import { placeFor, SpecialShow } from './santa-special.js';

// How near he has to be for you to hear his words, his bells and his tune
// (blocks), and to be drawn at all.
const HEAR = 42;
const RING = 75;
const SEEN = 260;
// His tune starts so long before he lands (sound.js jingleBells), to end as he
// does, and his words as he comes when he is first so near.
const TUNE_BEFORE = 18.5;
const HELLO_NEAR = 36;
// A bell rings on every hoofbeat, this far apart (seconds).
const BELL_GAP = 0.33;
// How near someone comes for him to turn to them, and to wave.
const LOOKS = 14;
const WAVES = 9;
// Asked for and not heard of again in this long, a present is asked for again.
const ASK_AGAIN_MS = 1500;
// A present out of his hands, in seconds: flying to you, sitting there shaking,
// opened, its toy off to you, and gone; and how far in front of you it lands.
const SHOW = { flies: 0.65, opens: 1.25, goes: 4.1, ends: 4.6 };
const IN_FRONT = 1.05;
// How far off his ground a reindeer still stands on its own, rather than level
// with the sleigh.
const UNEVEN = 2.2;

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const ease = (k) => 1 - (1 - k) ** 3;

export class SantaView {
  constructor(game) {
    this.g = game;
    // The visit going on ({ v, t0, flight, given }), and what is drawn of it.
    this.visit = null;
    this.model = null;
    // Presents being opened (the special ones apart), and the line he is saying
    // (boss-voice.js speaking).
    this.gifts = [];
    this.shows = [];
    this.said = null;
  }

  get renderer() {
    return this.g.renderer;
  }

  // How far into his visit he is, in seconds.
  get age() {
    return (performance.now() - this.visit.t0) / 1000;
  }

  // ------------------------------------------------ what the island says

  // Whether he is here as you arrive (room.js welcome): { v, age, given }.
  // again: the same island as before, back after losing touch or grown bigger.
  reset(row, again = false) {
    const v = row && typeof row === 'object' ? unpackVisit(row.v) : null;
    if (!v || !Number.isFinite(row.age)) {
      this.clear();
      return;
    }
    const given = (Array.isArray(row.given) ? row.given : []).filter(Number.isInteger).slice(0, 200);
    // (Still going: only where it is may have moved.)
    if (again && this.visit?.v.n === v.n) {
      Object.assign(this.visit, { v, flight: new Flight(v), given: new Set(given) });
      for (const s of this.shows) s.skip();
    }
    else this.begin(v, row.age, given);
    if (this.model && this.model.group.parent !== this.renderer.entities) this.renderer.entities.add(this.model.group);
  }

  begin(v, age, given = []) {
    this.over();
    this.visit = { v, t0: performance.now() - age * 1000, flight: new Flight(v), given: new Set(given), told: new Set(), waved: new Map(), askedAt: -Infinity, chat: Math.floor(Math.random() * CHATS.length) };
    // (Come in the middle of it, what is past is not said again.)
    const { flight, told } = this.visit;
    if (age > flight.lands + 8) for (const k of ['hello', 'landed', 'landing', 'tune', 'hopped']) told.add(k);
    else if (age > flight.lands - TUNE_BEFORE + 2) told.add('tune');
  }

  news(msg) {
    const g = this.g;
    if (msg.op === 'visit') {
      const v = unpackVisit(msg.v);
      if (!v) return;
      this.begin(v, Number.isFinite(msg.age) ? msg.age : 0);
      g.emit('toast', { icon: SANTA.icon, text: 'Sleigh bells in the sky! Santa Claus is on his way. Look up!' });
      g.sound.play('sleighbells', { near: 0.9, n: 6 });
    } else if (msg.op === 'drop') {
      const from = this.sack() ?? msg.from;
      const list = g.loot.float(msg.loot, from);
      if (!list.length || !g.near(from.x, from.y, from.z, 60)) return;
      g.sound.play('gift-drop');
      if (!this.visit?.told.has('drops')) {
        this.visit?.told.add('drops');
        g.emit('toast', { icon: '🎁', text: 'Santa is dropping presents! Run and pick them up: there are coins in them for everyone.' });
      }
    } else if (msg.op === 'gift') this.given(msg);
  }

  // Someone got their present from him: for you, what is in it is yours at once
  // (and counted as you see it come to you).
  given({ pid, toy: key, special, piece: also }) {
    const g = this.g;
    const toy = TOYS.find((t) => t.key === key);
    if (!toy || !Number.isInteger(pid) || !this.visit) return;
    this.visit.given.add(pid);
    const mine = pid === g.pid;
    if (Array.isArray(special)) {
      this.giveSpecial(pid, mine, special);
      return;
    }
    const have = mine ? g.profile.giveToy(key) : 0;
    if (mine) g.profile.earn(GIFT_COINS);
    const piece = pieceInfo(also);
    if (mine && piece) g.profile.pieceFromSanta(also);
    this.say(this.visit.given.size % 2 ? 'gift' : 'gift2');
    this.turnTo = pid;
    this.model?.santa?.playEmote('cheer');
    const at = this.placeOf(pid);
    const { stand } = this.visit.flight;
    if (!at || !this.standing) {
      if (mine) this.opened({ toy, have, piece });
      return;
    }
    // In front of them, on his side.
    const d = Math.hypot(stand.x - at.x, stand.z - at.z) || 1;
    const out = Math.min(IN_FRONT, d * 0.55);
    const x = at.x + ((stand.x - at.x) / d) * out;
    const z = at.z + ((stand.z - at.z) / d) * out;
    const y = this.renderer.groundUnder(x, Math.max(at.y, stand.y) + 0.6, z) ?? at.y;
    const model = giftModel(key, (this.visit.v.n + pid + this.visit.given.size) % 5, Boolean(this.renderer.life));
    this.renderer.entities.add(model.group);
    const yaw = Math.atan2(at.x - x, at.z - z);
    this.gifts.push({ model, pid, toy, piece, have, mine, t0: performance.now(), from: this.hands(), to: { x, y, z }, yaw, open: false });
  }

  // In front of him, where a present leaves his hands.
  hands() {
    const { stand } = this.visit.flight;
    const yaw = this.yaw ?? stand.yaw;
    return { x: stand.x + Math.sin(yaw) * 0.45, y: stand.y + 1, z: stand.z + Math.cos(yaw) * 0.45 };
  }

  // The very special present, for someone who never had it: yours and counted at
  // once, so nothing is lost by leaving in the middle of it; what came out of it is
  // told by the window that opens after it (ui-santa.js), not before.
  giveSpecial(pid, mine, spot) {
    const g = this.g;
    if (mine) {
      g.profile.earn(GIFT_COINS);
      g.profile.count('reindeer');
      this.counted(XP_FOR.reindeer.xp);
    }
    if (!this.placeOf(pid)) return;
    this.turnTo = pid;
    this.model?.santa?.playEmote('cheer');
    g.sound.play('gift-drop');
    this.shows.push(new SpecialShow(this, pid, this.hands(), spot));
  }

  // What came out of someone's special present, now going along with them: { sim,
  // model } as it is just now, or null (game.js syncPet).
  takeSpecial(pid) {
    return this.shows.find((s) => s.pid === pid)?.take() ?? null;
  }

  // They chose another pet than the one still waiting beside them: off it goes.
  chosen(pid) {
    const show = this.shows.find((s) => s.pid === pid);
    if (show?.waiting) show.leave();
  }

  // Your own special present, for as long as there is something to see of it.
  get special() {
    return this.shows.find((s) => s.mine) ?? null;
  }

  // Your present's toy is yours: counted (for the stickers, with its XP), and
  // told.
  opened({ toy, have, piece }) {
    const g = this.g;
    this.counted();
    g.profile.countToys();
    g.emit('toast', { icon: toy.icon, text: `Santa gave you a ${toy.name}${have === 1 ? ', a new one for your 🧸 collection' : ''}, and 🪙 ${GIFT_COINS} coins!` });
    if (piece) g.emit('toast', { icon: piece.price ? '✨' : '🪶', text: `And there was ${aPiece(piece)} in it, too! ${piece.price ? 'Build with it' : 'Hang it on a wall'}: it is in the 🧸 toy box.` });
  }

  // One more present from him (more: XP for what was in it, too).
  counted(more = 0) {
    const g = this.g;
    const b = g.me?.body;
    const xp = more + ((g.profile.data.stats.santa ?? 0) < XP_FOR.santa.cap ? XP_FOR.santa.xp : 0);
    if (b && xp) g.emit('reward', { x: b.x, y: b.y, z: b.z, xp });
    g.profile.count('santa');
  }

  // ------------------------------------------------ going up to him

  get standing() {
    return Boolean(this.visit) && this.visit.flight.standing(this.age);
  }

  // Whether you still have a present to come from him, this visit.
  get waiting() {
    return Boolean(this.visit) && !this.visit.given.has(this.g.pid);
  }

  // What there is to do with him beside you, on foot (on: your body): { kind
  // ('gift' or 'chat'), and the cell his button goes over }, or null.
  beside(on) {
    const g = this.g;
    if (!this.standing || g.watching || g.riding || g.aboard || g.seat || g.dizzy || g.hooping || g.fishing || g.pianoAt) return null;
    // (Nothing to do but watch, while your very special present opens.)
    if (this.special && !this.special.waiting) return null;
    const { stand } = this.visit.flight;
    if (Math.hypot(on.x - stand.x, on.z - stand.z) > SANTA_REACH || Math.abs(on.y - stand.y) > 2.5) return null;
    return { kind: this.waiting ? 'gift' : 'chat', x: stand.x - 0.5, y: stand.y, z: stand.z - 0.5 };
  }

  // What the button beside him says, and says to a screen reader.
  button(t) {
    return t.kind === 'gift' ? ['🎁 My present', 'Get your present from Santa Claus'] : ['🎅 Talk', 'Talk to Santa Claus'];
  }

  // Q, that button, or a tap on him: your present, the very special one if you
  // never had it, or else with a toy in it, one you do not have yet if there is
  // one; or, once you have it, a word with him.
  use() {
    const g = this.g;
    if (!g.santaTarget) return;
    const now = performance.now();
    if (this.waiting) {
      if (now - this.visit.askedAt < ASK_AGAIN_MS) return;
      this.visit.askedAt = now;
      const { pieces: have, brickDay: day, toys } = g.profile.data.gear;
      g.send({ t: 'santa', toy: giftToy(toys).key, ...(g.profile.data.stats.reindeer > 0 ? { piece: giftPiece({ have, day })?.key } : { special: placeFor(this) }) });
      return;
    }
    if (this.said && now < this.said.until) return;
    if (g.profile.look.pet?.kind === 'reindeer' && !this.visit.told.has('deer')) {
      this.visit.told.add('deer');
      this.say('deer');
      this.turnTo = g.pid;
      this.model?.santa?.playEmote('hearts');
      return;
    }
    this.visit.chat = (this.visit.chat + 1) % CHATS.length;
    this.say(CHATS[this.visit.chat]);
    this.turnTo = g.pid;
    this.model?.santa?.playEmote(['laugh', 'wave', 'hearts', 'surprise'][this.visit.chat % 4]);
  }

  // A tap on him: how far along the ray he is, or null (game.js aim).
  pick(ray, maxDist) {
    if (!this.standing) return null;
    const { stand } = this.visit.flight;
    const box = new THREE.Box3(new THREE.Vector3(stand.x - 0.5, stand.y, stand.z - 0.5), new THREE.Vector3(stand.x + 0.5, stand.y + 2.1, stand.z + 0.5));
    const at = new THREE.Ray(ray.origin, ray.dir).intersectBox(box, new THREE.Vector3());
    const dist = at ? at.distanceTo(ray.origin) : Infinity;
    return dist <= maxDist ? dist : null;
  }

  tap() {
    const g = this.g;
    if (g.santaTarget) {
      this.use();
      return;
    }
    g.emit('notice', { text: this.waiting ? 'Walk up to Santa Claus to get your present!' : 'Walk up to Santa Claus to talk to him!', level: 'info' });
  }

  // Where he is, for the map; null when he is not here.
  get at() {
    if (!this.visit) return null;
    const { x, y, z } = this.visit.flight.place(this.age);
    return { x, y, z };
  }

  // Over his head while he stands there with a present for you: where, and what.
  tag() {
    if (!this.standing || (this.said && performance.now() < this.said.until)) return null;
    const { stand } = this.visit.flight;
    return { x: stand.x, y: stand.y + 2.35, z: stand.z, waiting: this.waiting };
  }

  // ------------------------------------------------ talking

  // One of his lines, if you are near enough to hear it: out loud and in a
  // speech bubble over his head.
  say(key) {
    const g = this.g;
    const text = SANTA_SAYS[key];
    const p = this.head();
    if (!text || !p || !g.near(p.x, p.y, p.z, HEAR)) return false;
    const now = performance.now();
    const s = { who: 'santa', when: key, text, name: SANTA.name, icon: SANTA.icon, color: SANTA.color, p, start: now, until: now + sayingTime(text) * 1000, sound: false };
    this.said = s;
    g.sound
      .say(voiceUrl('santa', key))
      .then((secs) => {
        if (!secs || this.said !== s) return;
        s.sound = true;
        s.until = performance.now() + secs * 1000 + 350;
      })
      .catch(() => {});
    return true;
  }

  // Over the top of his hat, wherever he is.
  head() {
    if (!this.visit) return null;
    const f = this.visit.flight;
    const s = f.santa(this.age);
    if (s.how !== 'ride') return { x: s.x, y: s.y + 2.2, z: s.z };
    const p = f.place(this.age);
    return { x: p.x, y: p.y + 2.5, z: p.z };
  }

  // Where his sack is, behind him in the sleigh.
  sack() {
    if (!this.visit) return null;
    const p = this.visit.flight.place(this.age, -0.8);
    return { x: p.x, y: p.y + 0.9, z: p.z };
  }

  // How far (x, z) is from his sleigh and its team, on the ground there; and how
  // high to go there, to be over him and them.
  byTeam(x, z) {
    const { v, yaw, air } = this.visit?.flight ?? {};
    return v && !air ? nearTeam(v.x, v.z, yaw, { x, z }) : Infinity;
  }

  heightOver(x, z) {
    if (!this.standing) return -Infinity;
    const { stand, v } = this.visit.flight;
    return Math.max(Math.hypot(x - stand.x, z - stand.z) < 0.85 ? stand.y + 2.25 : -Infinity, this.byTeam(x, z) < 1 ? v.y + 1.95 : -Infinity);
  }

  placeOf(pid) {
    const g = this.g;
    if (pid === g.pid) return g.me?.body ?? null;
    return g.players.get(pid)?.avatar?.root.position ?? null;
  }

  // ------------------------------------------------ each frame

  update(dt) {
    this.updateGifts();
    this.shows = this.shows.filter((s) => s.update(dt));
    if (!this.visit) return;
    const age = this.age;
    const { flight } = this.visit;
    if (age >= flight.ends) {
      this.over();
      return;
    }
    const at = flight.place(age);
    const cam = this.renderer.camera.position;
    const far = Math.hypot(at.x - cam.x, at.y - cam.y, at.z - cam.z);
    this.tell(age, at);
    if (!this.model) {
      this.model = new SantaModel(Boolean(this.renderer.life));
      this.renderer.entities.add(this.model.group);
    }
    if (this.model.todo.length && !this.model.make()) return;
    this.model.group.visible = far < SEEN;
    if (!this.model.group.visible) return;
    this.pose(age, at, dt, far);
    this.sparkle(age, at, dt, far);
  }

  // What is said, rung and played as he comes and goes, each once.
  tell(age, at) {
    const g = this.g;
    const { flight, told } = this.visit;
    const once = (key, when) => {
      if (!when || told.has(key)) return false;
      told.add(key);
      return true;
    };
    const b = g.me?.body;
    const far = b ? Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) : Infinity;
    const phase = flight.phase(age);
    if (once('tune', age > flight.lands - TUNE_BEFORE && age < flight.lands + 3 && far < RING)) this.tune = g.sound.jingleBells();
    if (this.tune && far > RING * 1.3) this.hush();
    if (phase === 'in' && far < HELLO_NEAR && age < flight.lands - 4) {
      if (once('hello', true)) {
        this.say('hello');
        this.model?.santa?.playEmote('wave');
      }
    }
    if (once('landing', phase === 'here')) {
      const { x, z } = flight.air ? at : flight.stand;
      const steps = b ? Math.round(Math.hypot(b.x - x, b.z - z)) : 0;
      const way = b ? compass(x - b.x, z - b.z) : '';
      if (!flight.air) g.emit('toast', { icon: SANTA.icon, text: `Santa landed ${steps > 4 ? `${steps} steps ${way} of you` : 'right beside you'}! Go and see him: he has a present for you.` });
    }
    if (once('landed', flight.air ? phase === 'here' && age > flight.lands + 0.6 : age > flight.lands + HOP_DOWN[1] + 0.5 && phase === 'here')) this.say(flight.air ? 'hover' : 'landed');
    if (once('bye', age > flight.leaves - SAY_BYE && phase !== 'out')) {
      this.say('bye');
      this.model?.santa?.playEmote('wave');
    }
    // A bell on every hoofbeat, softer further off; not over his tune, which has
    // its own.
    this.bellAt ??= 0;
    if (flight.speed(age) > 1 && far < RING && age >= this.bellAt && !this.tune?.going) {
      this.beat = (this.beat ?? 0) + 1;
      this.bellAt = age + BELL_GAP;
      g.sound.play('sleighbells', { near: (1 - far / RING) ** 1.5 * (this.beat % 2 ? 1 : 0.6) });
    }
  }

  pose(age, at, dt, far) {
    const { renderer, model } = this;
    const { flight, v } = this.visit;
    const t = performance.now() / 1000;
    const body = model.sleigh.group;
    const speed = flight.speed(age);
    // Leaning into the turns, and rocking a little on the air.
    const lift = clamp(at.lift / 2, 0, 1) || (flight.air ? 1 : 0);
    const turning = wrap(flight.place(age + 0.12).yaw - flight.place(age - 0.12).yaw) / 0.24;
    this.lean = (this.lean ?? 0) + (clamp(-turning * 0.22, -0.32, 0.32) - (this.lean ?? 0)) * Math.min(1, dt * 3);
    body.rotation.order = 'YXZ';
    body.position.set(at.x, at.y + Math.sin(t * 2.1) * 0.07 * lift, at.z);
    body.rotation.set(-at.pitch * 0.85 + Math.sin(t * 1.7) * 0.025 * lift, at.yaw, this.lean * lift);
    renderer.placeShadow(model.shadow, at.x, at.y, at.z, 1);
    model.shadow.scale.multiplyScalar(1.1);
    // The lanterns, brighter in the dark.
    const dark = 1 - (renderer.env?.daylight ?? 1);
    for (const glow of model.sleigh.glows) glow.scale.setScalar((0.5 + 0.7 * dark) * (1 + 0.06 * Math.sin(t * 9 + glow.position.x)));

    model.team.forEach((m, i) => this.drive(m, i, age, dt, t, speed, v));
    this.moveSanta(age, dt, far);
    model.group.updateMatrixWorld(true);
    model.harness();
  }

  // A reindeer of his: galloping, on the ground or through the air; or standing
  // there on whatever ground is under it, looking about and nibbling at it.
  drive(m, i, age, dt, t, speed, v) {
    const { flight } = this.visit;
    const { ahead, side } = TEAM[i];
    const p = flight.place(age, ahead, side);
    const g = m.group;
    const under = this.renderer.groundUnder(p.x, v.y + 1.4, p.z);
    const ground = flight.air || under === null || Math.abs(under - v.y) > UNEVEN ? 0 : under - v.y;
    m.uneven = (m.uneven ?? ground) + (ground - (m.uneven ?? ground)) * Math.min(1, dt * 9);
    const up = clamp(p.lift / 1.5, 0, 1);
    const flying = flight.air || p.lift > 0.3;
    g.rotation.order = 'YXZ';
    g.position.set(p.x, p.y + m.uneven * (1 - up) + (flying ? Math.sin(t * 2.6 - i * 0.7) * 0.06 : 0), p.z);
    g.rotation.set(-p.pitch, p.yaw, 0);
    if (speed > 0.4 || flight.air) m.update(dt, 'run', true);
    else {
      if (t > (m.restless ?? 0)) {
        m.restless = t + 3 + Math.random() * 6;
        m.doing = Math.random() < 0.4 ? 'eat' : 'idle';
      }
      m.update(dt, m.doing ?? 'idle', false);
    }
    // (At a gallop that suits it: it goes faster over the sky than on its legs;
    // up in the air over one place, an easy trot on nothing.)
    m.hs = flight.air && speed < 0.4 ? 2.5 : Math.min(m.hs, 6);
    this.renderer.placeShadow(m.shadow, g.position.x, g.position.y, g.position.z, 1);
  }

  moveSanta(age, dt, far) {
    const { model } = this;
    const { flight, waved } = this.visit;
    const { santa } = model;
    const s = flight.santa(age);
    const riding = s.how === 'ride';
    model.seat(riding);
    const root = santa.root;
    if (riding) {
      // Waving down at you now and then as he goes over.
      this.waveAt ??= age + 2;
      if (age > this.waveAt && far < 50) {
        this.waveAt = age + 5 + Math.random() * 3;
        santa.playEmote('wave');
      }
      santa.update(dt, ANIM.sit, 0);
      santa.shadow.visible = false;
      this.yaw = null;
    } else {
      let want = s.yaw;
      if (s.how === 'stand') {
        const near = this.whoToFace(s);
        if (near) {
          want = Math.atan2(near.x - s.x, near.z - s.z);
          // A wave for whoever comes up to him, each now and then.
          if (near.far < WAVES && age > (waved.get(near.pid) ?? 0) && !santa.emote) {
            waved.set(near.pid, age + 14);
            santa.playEmote('wave');
          }
        }
      }
      this.yaw ??= s.yaw;
      this.yaw += wrap(want - this.yaw) * Math.min(1, dt * 5);
      const y = s.how === 'stand' ? (this.renderer.groundUnder(s.x, s.y + 1.2, s.z) ?? s.y) : s.y;
      root.position.set(s.x, y, s.z);
      root.rotation.y = this.yaw;
      santa.update(dt, s.how === 'hop' ? ANIM.air : ANIM.idle, 0);
      this.renderer.placeShadow(santa.shadow, s.x, y, s.z, 1.35);
      if (s.how === 'hop' && s.k > 0.9 && !this.visit.told.has('hopped')) {
        this.visit.told.add('hopped');
        for (let i = 0; i < 8; i++) this.puff(s.x, s.y, s.z, 0.3, i / 8);
      }
    }
    // Talking, his head nods along and his tummy shakes.
    const talk = talkLevel(this.g, 'santa');
    santa.head.rotation.x -= talk * 0.1;
    model.shake(talk);
    if (this.said) this.said.p = this.head();
  }

  // Who he turns to: whoever he is talking to while he does, or the nearest; or
  // that box, once it starts moving about by itself.
  whoToFace(s) {
    const g = this.g;
    const box = this.shows.find((o) => o.box && o.stirring);
    if (box) return { ...box.at, far: Infinity, pid: box.pid };
    if (this.turnTo && !(this.said && performance.now() < this.said.until)) this.turnTo = null;
    let best = null;
    for (const p of g.players.values()) {
      const at = this.placeOf(p.id);
      if (!at || (p.me && g.watching)) continue;
      const far = Math.hypot(at.x - s.x, at.z - s.z);
      if (far > LOOKS || Math.abs(at.y - s.y) > 8) continue;
      const d = p.id === this.turnTo ? -1 : far;
      if (!best || d < best.d) best = { x: at.x, z: at.z, far, d, pid: p.id };
    }
    return best;
  }

  // Sparkles after him through the air, and snow thrown up as he touches down.
  sparkle(age, at, dt, far) {
    if (far > 110) return;
    const { flight } = this.visit;
    const fx = this.renderer.effects;
    const speed = flight.speed(age);
    if (speed > 2 && (at.lift > 0.4 || flight.air)) {
      const from = [flight.place(age, -1.5), flight.place(age, TEAM[0].ahead, 0), flight.place(age, TEAM[1].ahead, 0.55), flight.place(age, TEAM[4].ahead, -0.55)];
      this.dust = (this.dust ?? 0) + dt * 42;
      while (this.dust >= 1) {
        this.dust -= 1;
        const p = Math.random() < 0.6 ? from[0] : from[1 + Math.floor(Math.random() * 3)];
        const wide = p === from[0] ? 1.1 : 0.4;
        fx.add('sparkle', p.x + (Math.random() - 0.5) * wide, p.y + 0.15 + Math.random() * 0.3, p.z + (Math.random() - 0.5) * wide, { vx: (Math.random() - 0.5) * 0.7, vy: -0.3 - Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.7, size: 0.16 + Math.random() * 0.2, life: 1 + Math.random() * 0.8, spin: 3, color: ['#ffe680', '#ffffff', '#ffd24a', '#bfe6ff', '#ff9aa8'][Math.floor(Math.random() * 5)] });
      }
    } else if (speed > 1.5 && !flight.air && Math.random() < dt * 40) {
      const side = Math.random() < 0.5 ? 0.52 : -0.52;
      const p = flight.place(age, 0.4 + Math.random(), side);
      this.puff(p.x, p.y, p.z, 0.24, Math.random());
    }
  }

  puff(x, y, z, size, turn) {
    const a = turn * TAU;
    this.renderer.effects.add('puff', x, y + 0.08, z, { vx: Math.cos(a) * 0.9, vy: 0.5, vz: Math.sin(a) * 0.9, size, grow: 0.8, drag: 1.5, life: 0.55, color: '#ffffff' });
  }

  // The presents he has handed over, each flying to whoever it is for, landing in
  // front of them, shaking, opening, its toy hopping about and off to them.
  updateGifts() {
    const now = performance.now();
    for (const s of [...this.gifts]) {
      const e = (now - s.t0) / 1000;
      const { group } = s.model;
      // (Whatever else is in it made ready to be drawn, before it opens.)
      if (s.piece && !s.model.also) this.renderer.expect(s.piece.id);
      if (e >= SHOW.ends) {
        this.endGift(s);
        continue;
      }
      if (e < SHOW.flies) {
        const k = e / SHOW.flies;
        const h = 4 * k * (1 - k) * 1.1;
        group.position.set(s.from.x + (s.to.x - s.from.x) * k, s.from.y + (s.to.y - s.from.y) * k + h, s.from.z + (s.to.z - s.from.z) * k);
        group.rotation.set(0, s.yaw + (1 - k) * 5, 0);
        group.scale.setScalar(0.35 + 0.65 * ease(k));
        s.model.open(-1);
        continue;
      }
      if (e < SHOW.opens) {
        // Landed: a squash, then a shake or two, as if something were in there.
        const k = (e - SHOW.flies) / (SHOW.opens - SHOW.flies);
        if (!s.landed) {
          s.landed = true;
          for (let i = 0; i < 7; i++) this.puff(s.to.x, s.to.y, s.to.z, 0.2, i / 7);
          if (this.g.near(s.to.x, s.to.y, s.to.z, 24)) this.g.sound.play('gift-shake');
        }
        const squash = Math.max(0, 1 - k * 5) * 0.25;
        group.position.set(s.to.x, s.to.y, s.to.z);
        group.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
        group.rotation.set(Math.sin(k * 34) * 0.1 * Math.sin(k * Math.PI), s.yaw, Math.cos(k * 29) * 0.13 * Math.sin(k * Math.PI));
        continue;
      }
      if (!s.open) this.openGift(s);
      const open = e - SHOW.opens;
      s.model.open(open);
      group.rotation.set(0, s.yaw, 0);
      group.scale.setScalar(1);
      if (e > SHOW.goes) this.takeToy(s, (e - SHOW.goes) / (SHOW.ends - SHOW.goes));
    }
  }

  openGift(s) {
    const g = this.g;
    s.open = true;
    if (s.piece) s.model.add(this.renderer.pieceModel(s.piece.id), !s.piece.price);
    if (g.near(s.to.x, s.to.y, s.to.z, 30)) {
      this.renderer.effects.confetti(s.to.x, s.to.y + 0.7, s.to.z, 60, 0.7);
      this.renderer.effects.sparkles(s.to.x, s.to.y + 0.9, s.to.z, 14);
      g.sound.play('present');
    }
  }

  // The toy off to whoever it is for, the box shrinking away under it: told of
  // now if it is you (his words, by now said, would hide it).
  takeToy(s, k) {
    if (s.mine && !s.told) {
      s.told = true;
      this.opened(s);
    }
    const { also, group, toy } = s.model;
    const at = this.placeOf(s.pid);
    const small = 1 - k * 0.8;
    if (at) {
      const p = group.worldToLocal(new THREE.Vector3(at.x, at.y + 0.9, at.z));
      toy.position.lerp(p, ease(k));
      also?.position.lerp(p, ease(k));
    }
    toy.scale.setScalar(Math.max(0.001, 0.62 * small));
    also?.scale.setScalar(Math.max(0.001, also.userData.size * small));
    for (const o of group.children) if (o !== toy && o !== also) o.scale.setScalar(Math.max(0.001, 1 - ease(k)));
  }

  endGift(s) {
    if (s.mine && !s.told) this.opened(s);
    s.model.also?.userData.done();
    s.model.group.removeFromParent();
    this.gifts.splice(this.gifts.indexOf(s), 1);
  }

  // His tune stopped, if it is going.
  hush() {
    this.tune?.stop();
    this.tune = null;
  }

  // All of it gone: you are off this island.
  clear() {
    this.over();
    for (const s of this.shows) s.dispose();
    this.shows = [];
  }

  // This visit of his over.
  over() {
    for (const s of [...this.gifts]) this.endGift(s);
    this.hush();
    this.model?.dispose();
    Object.assign(this, { visit: null, model: null, said: null, turnTo: null, yaw: null, waveAt: null, bellAt: null, lean: 0, dust: 0 });
  }
}
