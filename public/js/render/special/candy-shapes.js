// The shapes of the candy bricks, whole and with bites out of them, mixed for
// the oven the sweets are baked in (render/sweets/oven.js). Only their shapes:
// what is on them, and what is inside where they are bitten, is painted dot by
// dot in their shader (candy.js). Each is a cell across, its middle at the
// origin.
import { BITES, BLOCKS, CANDY_BRICKS } from '../../shared/blocks.js';
import { fbm, LOOKS } from '../sweets/batter.js';
import { STUD_H, STUD_R } from './shapes.js';

const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math;

// How round the edges of each are, and those of the stud on it (worn); and how
// it swells between them (n: 2 would be a ball, a great many a cube), or
// whether it is scored into squares; and how far it sinks into itself.
export const FORMS = {
  'chocolate-brick': { r: 0.05, worn: 0.026, squares: true },
  'gummy-brick': { r: 0.13, worn: 0.045 },
  'peppermint-brick': { r: 0.08, worn: 0.03 },
  'marshmallow-brick': { swell: 5.2, worn: 0.055 },
  'caramel-brick': { r: 0.1, worn: 0.04, sag: 0.012 },
  'rainbow-brick': { r: 0.06, worn: 0.03 },
};
export const CANDY_KEYS = CANDY_BRICKS.map((id) => BLOCKS[id].key);

const HALF = 0.5;
// How far a point is out of a box `half` a side with edges rounded by r.
function boxed(x, y, z, half, r) {
  const [a, b, c] = [abs(x) - half + r, abs(y) - half + r, abs(z) - half + r];
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
}
const swollen = (x, y, z, n) => (abs(x) ** n + abs(y) ** n + abs(z) ** n) ** (1 / n) - HALF;
// (The grooves of one scored into squares are shallower here than in the whole
// one, so that a skin as coarse as this can follow them.)
const groove = (v) => 0.03 * max(0, 1 - abs(v) / 0.05);
function whole({ r, squares, swell }, x, y, z) {
  if (swell) return swollen(x, y, z, swell);
  return boxed(x, y, z, HALF, r) + (squares ? max(groove(x), groove(y), groove(z)) : 0);
}
// The further out of two, rounded where they meet: no edge thinner than
// anything to eat would be.
function meet(a, b, k = 0.035) {
  const h = max(k - abs(a - b), 0) / k;
  return max(a, b) + (h * h * k) / 4;
}
// Out of the stud on its top, which goes on down into it.
function studded({ worn }, x, y, z) {
  const [a, b] = [hypot(x, z) - STUD_R + worn, abs(y - 0.3) - (HALF + STUD_H - 0.3) + worn];
  return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - worn;
}

// The bites, in the order they are taken: the middle of each and how far
// round it goes. Teeth leave a scallop each along its edge.
const MOUTHFULS = [
  [0.3, 0.56, 0.52, 0.5],
  [-0.4, 0.5, 0.38, 0.53],
  [0.42, 0.42, -0.3, 0.6],
  [-0.34, 0.42, -0.36, 0.7],
];
function bitten(x, y, z, [cx, cy, cz, r]) {
  const [vx, vy, vz] = [x - cx, y - cy, z - cz];
  const d = sqrt(vx * vx + vy * vy * 1.1 + vz * vz);
  // (Further off than teeth reach.)
  if (abs(d - r) > 0.12) return d - r;
  // Round the way it was bitten, down into the middle of the brick.
  const l = hypot(cx, cz);
  const across = (vx * cz - vz * cx) / l;
  const along = (vx * cx + vz * cz) / l;
  const phi = atan2(vy * 0.8 - along * 0.6, across);
  return d - r - 0.022 * abs(sin(phi * 6.5)) - 0.014 * fbm(x * 8, y * 8, z * 8, 2);
}

// Without the bits bitten right off, left hanging in the air: of `n` corners
// joined by these triangles, only the biggest piece.
function inOnePiece(idx, n) {
  const of = Int32Array.from({ length: n }, (_, i) => i);
  const root = (i) => {
    while (of[i] !== i) i = of[i] = of[of[i]];
    return i;
  };
  for (let i = 0; i < idx.length; i += 3) {
    of[root(idx[i])] = root(idx[i + 1]);
    of[root(idx[i + 1])] = root(idx[i + 2]);
  }
  const size = new Int32Array(n);
  for (const i of idx) size[root(i)]++;
  const best = size.indexOf(max(...size));
  return idx.filter((_, i) => root(idx[i - (i % 3)]) === best);
}

// One with `left` bites of it there: whole, or what is left of it, with the
// stud on it (studs) bitten along with it.
function brick(t, key, left, studs) {
  const form = FORMS[key];
  const b = key === 'gummy-brick' ? t.gel : t.solid;
  const look = LOOKS.candy;
  t.floor = -HALF;
  if (left < BITES) {
    const bites = MOUTHFULS.slice(0, BITES - left);
    const shape = {
      at: (x, y, z) => {
        let d = whole(form, x, y, z);
        if (studs) d = min(d, studded(form, x, y, z));
        for (const m of bites) d = meet(d, -bitten(x, y, z, m));
        return d;
      },
    };
    const far = HALF + 0.03;
    b.skin(shape, { lo: [-far, -far, -far], hi: [far, far + (studs ? STUD_H : 0), far], cell: 0.033, look });
    b.idx = inOnePiece(b.idx, b.pos.length / 3);
    return;
  }
  t.open = true;
  if (form.swell) {
    b.box(1, 1, 1, { r: 0.12, segs: 2, fill: 6, look, bend: (p) => { const k = HALF / (swollen(...p, form.swell) + HALF); for (let i = 0; i < 3; i++) p[i] *= k; } });
  } else if (form.squares) {
    for (const x of [-0.25, 0.25]) for (const y of [-0.25, 0.25]) for (const z of [-0.25, 0.25]) {
      const from = b.idx.length;
      b.box(0.5, 0.5, 0.5, { r: form.r, segs: 2, look, bend: (p) => { p[0] += x; p[1] += y; p[2] += z; } });
      // (Not the sides of the squares against each other, down inside it.)
      const outside = [];
      for (let i = from; i < b.idx.length; i += 3) {
        const mid = [0, 1, 2].map((a) => (b.pos[b.idx[i] * 3 + a] + b.pos[b.idx[i + 1] * 3 + a] + b.pos[b.idx[i + 2] * 3 + a]) / 3);
        if (max(...mid.map(abs)) > HALF - form.r) outside.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]);
      }
      b.idx.length = from;
      b.idx.push(...outside);
    }
  } else {
    const { r, sag = 0 } = form;
    b.box(1, 1, 1, { r, segs: sag ? 3 : 4, fill: sag ? 5 : 1, look, bend: sag ? (p) => { const k = 1 - sag * (1 + fbm(p[0] * 2.1, p[1] * 2.1, p[2] * 2.1, 2)) * (1 + p[1]); p[0] *= k; p[2] *= k; } : null });
  }
}

// The stud on top of a whole one.
function stud(t, key) {
  const { worn } = FORMS[key];
  const top = HALF + STUD_H;
  const points = [[STUD_R, HALF - 0.04], [STUD_R, top - worn]];
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * (PI / 2);
    points.push([STUD_R - worn + cos(a) * worn, top - worn + sin(a) * worn]);
  }
  points.push([0, top]);
  t.open = true;
  (key === 'gummy-brick' ? t.gel : t.solid).turned(points, { segs: 34, look: LOOKS.candy });
}

// For the oven, by what each is called there: with so many bites left, and
// whether its stud is there and bitten too.
export const brickKind = (key, left, studs = false) => `${key}/${left}${studs && left < BITES ? '+' : ''}`;
export const studKind = (key) => `${key}/stud`;
export const BRICK_RECIPES = {};
for (const key of CANDY_KEYS) {
  BRICK_RECIPES[studKind(key)] = (t) => stud(t, key);
  for (let left = 0; left <= BITES; left++) for (const studs of [false, true]) BRICK_RECIPES[brickKind(key, left, studs)] = (t) => brick(t, key, left, studs);
}
