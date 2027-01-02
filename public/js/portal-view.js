// The portal to Adventure Isle's next stage, once this one is won (ui.js
// nextStageNews): it opens a few steps from you, wherever in the story you are
// — on an island's ground, round a body of the Land of Nod, along a page of
// the Storybook or beside you on a concert stage — and walked into, it takes
// you on (game.js says 'portal-enter').
//
// Friends near each other have the one portal: the first page to open one
// tells the island, which tells everyone (room.js portalOp), and whoever is
// near one already told of has that instead of one of their own.
import { portalModel } from './render/portal-model.js';
import { quatOf } from './render/nod/kit.js';
import * as B from './shared/blocks.js';
import { dist3, flatUnit, sub, turn } from './shared/nod/shape.js';
import { bodyOverlapsSolid, BODY } from './shared/physics.js';
import { PORTAL_NEAR } from './shared/adventure.js';

const UP = { x: 0, y: 1, z: 0 };
// How far from you it opens: the first of these with room for it.
const FAR = [4, 3.2, 5, 6];
// Walked into: this near its middle over the ground, and no further up or down.
const IN = 0.85;
const TALL = 2;
const OPEN_MS = 700;
// How long the island has to say a friend's is near enough (ms).
const ASK_MS = 500;

// Somewhere on an island for it, round whoever stands at b: on ground as high
// as theirs, give or take a step, with room for it and nothing in the way from
// them to it; those nearest the way `yaw` looks first. Null with none.
export function portalSpot(world, b, yaw = 0) {
  const ground = (x, z, y) => world.groundBelow(Math.floor(x), Math.floor(y + 1.2), Math.floor(z)) + 1;
  const wet = (x, y, z) => [B.WATER, B.LAVA].includes(world.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  for (const far of FAR) {
    for (let i = 0; i < 16; i++) {
      // Straight ahead, then a little to one side and the other, and so on round.
      const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const dir = { x: -Math.sin(a), z: -Math.cos(a) };
      let y = b.y;
      let fits = true;
      for (let d = 0.5; d <= far && fits; d += 0.5) {
        const p = { x: b.x + dir.x * d, z: b.z + dir.z * d };
        const at = ground(p.x, p.z, y);
        fits = Math.abs(at - y) <= 1.1 && !wet(p.x, at, p.z) && !bodyOverlapsSolid(world, { ...p, y: at + 0.01, radius: BODY.radius, height: BODY.height });
        // (A body's sides may be over the step up it is on its way to.)
        if (!fits && Math.abs(at - y) <= 1.1 && !wet(p.x, at, p.z)) fits = !bodyOverlapsSolid(world, { ...p, y: at + 1.01, radius: BODY.radius, height: BODY.height });
        y = at;
      }
      const at = { x: b.x + dir.x * far, y, z: b.z + dir.z * far };
      if (fits && !bodyOverlapsSolid(world, { ...at, y: y + 0.05, radius: 0.9, height: 2.6 })) return at;
    }
  }
  return null;
}

export class PortalView {
  constructor(game) {
    this.g = game;
    this.known = [];
    this.at = null;
    this.model = null;
  }

  // The portals the island tells of: [x, y, z] each (as you arrive).
  reset(rows) {
    this.shut();
    this.known = [];
    for (const at of Array.isArray(rows) ? rows.slice(0, 16) : []) this.news(at);
  }

  news(at) {
    if (Array.isArray(at) && at.length === 3 && at.every(Number.isFinite)) this.known.push({ x: at[0], y: at[1], z: at[2] });
  }

  // Open from now on, with the next chapter's picture over it.
  open(icon) {
    if (this.icon === icon) return;
    this.shut();
    this.icon = icon;
    this.askedAt = 0;
  }

  shut() {
    this.model?.group.removeFromParent();
    this.model?.dispose();
    this.model = null;
    this.at = null;
    this.icon = null;
  }

  // The one already told of that is nearest you, near enough to be yours too.
  friends() {
    const me = this.g.me.body;
    const near = this.known.filter((p) => dist3(p, me) < PORTAL_NEAR);
    return near.sort((a, b) => dist3(a, me) - dist3(b, me))[0] ?? null;
  }

  // Where one of your own would open; null while there is nowhere (in the
  // middle of a flight from one body to another, say).
  spot() {
    const g = this.g;
    const b = g.me.body;
    // (Hanging over the back of the stage, clear of the panel.)
    if (g.gig) return { x: b.x + 10.2, y: b.y + 3.2, z: b.z - 5.4 };
    if (g.book) {
      const { level, h } = g.book;
      for (const far of [...FAR, 2.4]) {
        for (const side of [h.face, -h.face]) {
          const x = h.x + side * far;
          const y = x > 1 && x < level.w - 1 ? level.ground(Math.floor(x), Math.floor(h.y + 0.5)) : null;
          if (y !== null && y > h.y - 4 && !level.solid(Math.floor(x), y) && !level.solid(Math.floor(x), y + 1)) return { x, y, z: 0 };
        }
      }
      return h.ground ? { x: h.x, y: h.y, z: 0 } : null;
    }
    if (g.nod) {
      const { w, cam } = g.nod;
      if (g.nod.flight || !w.onGround || !w.body) return null;
      for (const far of FAR) {
        for (let i = 0; i < 12; i++) {
          const dir = turn(flatUnit(cam.fwd, w.up), w.up, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6));
          const p = w.body.land({ x: w.x + dir.x * far, y: w.y + dir.y * far, z: w.z + dir.z * far });
          const gap = dist3(p, w);
          if (gap > 2.2 && gap < far + 2.5) return { x: p.x, y: p.y, z: p.z };
        }
      }
      return { x: w.x, y: w.y, z: w.z };
    }
    return portalSpot(g.world, b, g.renderer.view.yaw) ?? { x: b.x, y: b.y, z: b.z };
  }

  upAt(p) {
    return this.g.nod ? this.g.nod.space.up(p.x, p.y, p.z) : UP;
  }

  // Each frame.
  update(dt) {
    const g = this.g;
    if (!this.icon || !g.me?.body || g.watching) return;
    const now = performance.now();
    if (!this.at) {
      // (A concert stage has a place of its own for it, the same for everyone.)
      const at = g.gig ? this.spot() : this.friends();
      if (at) this.appear(at, now);
      else if (!this.askedAt) {
        const own = this.spot();
        if (!own) return;
        this.askedAt = now;
        this.own = own;
        g.send({ t: 'portal', at: [own.x, own.y, own.z].map((v) => Math.round(v * 100) / 100) });
      } else if (now - this.askedAt > ASK_MS) this.appear(this.own, now);
      return;
    }
    const { at, up, model } = this;
    const cam = g.renderer.camera.position;
    const way = sub(cam, at);
    // (Always facing you, as the sign over it has to.)
    model.group.position.set(at.x, at.y, at.z - (g.book ? 0.7 : 0));
    quatOf(up, g.book ? { x: 0, y: 0, z: 1 } : flatUnit(way, up), model.group.quaternion);
    const k = Math.min(1, (now - this.openedAt) / OPEN_MS);
    model.update(now / 1000, 1 - (1 - k) ** 3);
    if (Math.random() < dt * 9) {
      const a = Math.random() * Math.PI * 2;
      const side = { x: Math.cos(a), y: Math.random() * 2.2, z: Math.sin(a) };
      g.renderer.effects.add('sparkle', at.x + side.x + up.x * side.y, at.y + up.y * side.y, at.z + side.z + up.z * side.y, { vx: up.x * 0.7, vy: up.y * 0.7, vz: up.z * 0.7, size: 0.18, life: 0.9, color: ['#bfeaff', '#c9b6ff', '#ffc4ea'][Math.floor(Math.random() * 3)], spin: 3 });
    }
    // Opened right where you are, it waits for you to step out of it first.
    const inside = !g.gig && !g.dizzy && this.touches(g.me.body);
    if (!inside) this.ready = true;
    else if (this.ready && k >= 1) g.emit('portal-enter');
  }

  touches(b) {
    const d = sub(b, this.at);
    const { up } = this;
    const high = d.x * up.x + d.y * up.y + d.z * up.z;
    return Math.abs(high) < TALL && Math.hypot(d.x - up.x * high, d.y - up.y * high, d.z - up.z * high) < IN;
  }

  appear(at, now) {
    const g = this.g;
    this.at = at;
    this.up = this.upAt(at);
    this.ready = false;
    this.openedAt = now;
    this.model = portalModel(this.icon);
    g.renderer.entities.add(this.model.group);
    g.sound.play('treasure');
    const mid = { x: at.x + this.up.x * 1.2, y: at.y + this.up.y * 1.2, z: at.z + this.up.z * 1.2 };
    g.renderer.effects.sparkles(mid.x, mid.y, mid.z, 26, ['#bfeaff', '#c9b6ff', '#ffc4ea', '#ffffff']);
  }
}
