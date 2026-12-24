// The vehicles of a Real Island, as big as the toy ones (render/vehicle-
// models.js) and moved by the same drive(): a little open roadster in deep
// paint and chrome, a varnished runabout with an outboard on it, a drilling
// machine on rubber tracks, a mine cart, a kick scooter, an ash sled, an
// open-top tour bus, a ferry of planks and canvas, a helicopter with a glass
// bubble, a hot-air balloon with a wicker basket, a painter's van with a
// roller, a ride-on mower and a go-kart; and a hoop and a jump rope lying on
// the grass. Each is { group, body, head, pad, glow … } as they are there,
// facing +z. Their seats are leather, the colour of whoever sits in them.
import * as THREE from '../../../vendor/three.module.js';
import { smax, smin, smooth as ss } from '../dog-sculpt.js';
import { mesh, ownOf, toyMaterial } from '../toon.js';
import { stuff } from './body.js';
import { band, picture, sheet } from './forms.js';
import { jet } from './gear.js';
import { WHEELS } from './holds.js';
import { alloy, at3, capsule, chrome, cushion, drumX, drumY, drumZ, headlamp, hide, hoopOf, kit, lacquer, laid, lampGlass, pipe, plastic, rbox, rubber, seam, shell, slab, steelRim, steering, turned, varnish, wheelOn } from './shells.js';

const { abs, cos, max, min, PI, sin, sqrt } = Math;
const SEAT = '#7a4327';

// The parts every vehicle has: as the toy ones' rig().
function base({ seat = SEAT, lamp = '#ffeccb' } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const head = new THREE.Group();
  body.add(head);
  const glow = lampGlass('#eef2f2', lamp);
  const v = { group, body, head, pad: leatherOf(seat), glow, owned: [glow], padColor: seat, vehicle: true, eyes: null, seatPads: [] };
  return v;
}
const leatherOf = (color) => ownOf(hide(color));
// A seat's own leather, for a friend riding along (v.seatPads).
function friendPad(v) {
  const pad = leatherOf(v.padColor);
  v.owned.push(pad);
  v.seatPads.push(pad);
  return pad;
}
const red = () => stuff('#a3130d', 'gem', { emissive: '#ff2a14', emissiveIntensity: 0.35 });
const amber = () => stuff('#d9720f', 'gem', { emissive: '#ff8a1c', emissiveIntensity: 0.25 });
const plain = (v, paint, more = {}) => ({ paint, chrome: chrome(), alloy: alloy(), iron: stuff('#5a5d62', 'iron'), black: plastic('#1a1a1d'), rubber: rubber(), cream: lacquer('#e9e2d0'), white: lacquer('#eeece6'), lens: v.glow, red: red(), amber: amber(), pad: v.pad, tan: hide(SEAT), wood: varnish('#8a5228'), brass: stuff('#c9983f', 'gilt'), tube: alloy('#8f959b', 0.3), dial: stuff('#f2efe4', 'paper'), rim: lacquer('#e9e2d0'), ...more });

// A number plate, w by h, facing +z: black on white, in an alloy frame.
function plate(text, w, h, back = '#f1efe6') {
  const map = picture(`plate|${text}|${back}`, 256, Math.round((256 * h) / w), (ctx, W, H) => {
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1b1b1d';
    ctx.lineWidth = H * 0.05;
    ctx.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
    ctx.fillStyle = '#17171a';
    ctx.font = `bold ${H * 0.66}px "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H * 0.53, W * 0.86);
  });
  const g = new THREE.BoxGeometry(w, h, 0.006);
  const m = new THREE.Mesh(g, toyMaterial({ color: '#ffffff', map, roughness: 0.4 }));
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ car

const CARS = ['#8c1510', '#16356e', '#c48a14', '#b4727c', '#17442f', '#b0480f'];
// How far a point is from the roadster's body: a tub drawn in at the nose, its
// wings swelling out over the wheels, hollow where one sits.
const arch = (ax, y, z, X, Y, Z, r, h) => smax(drumX(ax, y, z, X, Y, Z, r, h, min(h, r) * 0.8), Y - 0.035 - y, 0.02);
function carSkin(x, y, z) {
  const ax = abs(x);
  const wide = 0.4 - 0.055 * ss(0.3, 0.8, z) - 0.035 * ss(-0.45, -0.8, z) - 0.25 * (y - 0.42) ** 2;
  const high = (z > 0 ? 0.652 - 0.115 * ss(0.22, 0.86, z) : 0.64 - 0.16 * ss(-0.46, -0.9, z)) - 0.42 * x * x;
  let d = smax(smax(ax - wide, y - high, 0.08), 0.17 - y, 0.05);
  d = smax(d, smax(z - 0.752 + 0.5 * x * x + 0.7 * (y - 0.44) ** 2, -z - 0.76 + 0.45 * x * x + 0.9 * (y - 0.4) ** 2, 0.01), 0.08);
  d = smin(d, arch(ax, y, z, 0.4, 0.2, 0.48, 0.292, 0.085), 0.075);
  d = smin(d, arch(ax, y, z, 0.4, 0.2, -0.48, 0.292, 0.085), 0.075);
  // The lamps' pods, on the front wings; the step between the wings.
  d = smin(d, capsule(ax, y, z, [0.285, 0.492, 0.6], [0.285, 0.492, 0.7], 0.072), 0.05);
  d = smin(d, rbox(ax, y, z, 0.42, 0.2, 0, 0.055, 0.016, 0.26, 0.014), 0.03);
  for (const Z of [0.48, -0.48]) d = smax(d, -drumX(ax, y, z, 0.54, 0.2, Z, 0.236, 0.21, 0.02), 0.014);
  d = smax(d, -rbox(x, y, z, 0, 0.62, -0.14, 0.33, 0.34, 0.325, 0.08), 0.024);
  d = smax(d, -rbox(x, y, z, 0, 0.41, 0.28, 0.27, 0.13, 0.26, 0.05), 0.01);
  return smax(d, -rbox(x, y, z, 0, 0.405, 0.78, 0.168, 0.088, 0.075, 0.07), 0.018);
}
const carDark = (x, y, z) => {
  const ax = abs(x);
  if (y < 0.19) return 0.1;
  if (min(rbox(x, y, z, 0, 0.62, -0.14, 0.33, 0.34, 0.325, 0.08), rbox(x, y, z, 0, 0.41, 0.28, 0.27, 0.13, 0.26, 0.05)) < 0.004 && y < 0.62) return [0.09, 0.075, 0.07];
  if (rbox(x, y, z, 0, 0.405, 0.78, 0.168, 0.088, 0.075, 0.07) < 0.003) return 0.02;
  for (const Z of [0.48, -0.48]) if (ax < 0.455 && drumX(ax, y, z, 0.54, 0.2, Z, 0.236, 0.21, 0.02) < 0.002) return 0.05;
  return 1;
};

const both = (add) => (what, g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, tint = 1) => {
  for (const side of [-1, 1]) add(what, g, at3(side * x, y, z, rx, side * ry, side * rz, typeof s === 'number' ? [side * s, s, s] : [side * s[0], s[1], s[2]]), tint);
};

// A dial set in a panel, facing -z: its ring, its face and its needle.
function dial(add, x, y, z, r, tilt = 0, turn = 0.6) {
  const m = at3(x, y, z, tilt, PI, 0);
  add('chrome', turned([[r * 0.88, 0], [r * 0.92, r * 0.24], [r * 1.06, r * 0.24], [r * 1.14, 0]], 'z', 28), m);
  add('dial', new THREE.CircleGeometry(r * 0.9, 24), m.clone().multiply(at3(0, 0, r * 0.05)), 0.9);
  for (let k = 0; k <= 8; k++) {
    const a = -PI * 0.2 + (k / 8) * PI * 1.4;
    add('black', slab(r * 0.09, r * 0.02, r * 0.02), m.clone().multiply(at3(cos(a) * r * 0.72, sin(a) * r * 0.72, r * 0.06, 0, 0, a)));
  }
  add('red', slab(r * 0.36, r * 0.022, r * 0.02), m.clone().multiply(at3(cos(turn) * r * 0.3, sin(turn) * r * 0.3, r * 0.1, 0, 0, turn)));
}

// A windscreen: a pane in a chrome frame, w and h its halves, leaning back.
function windscreen(add, x, y, z, w, h, lean, corner = 0.05, r = 0.009) {
  const m = at3(x, y, z, -lean);
  add('chrome', hoopOf(w, h, corner, r), m);
  add('glass', sheet(12, 6, (u, v) => {
    const [a, b] = [(u * 2 - 1) * w, (v * 2 - 1) * h];
    // (Round at its corners, as its frame.)
    const [cx, cy] = [max(0, abs(a) - (w - corner)), max(0, abs(b) - (h - corner))];
    const l = Math.hypot(cx, cy);
    const k = l > corner ? corner / l : 1;
    return [Math.sign(a) * (min(abs(a), w - corner) + cx * k), Math.sign(b) * (min(abs(b), h - corner) + cy * k), 0];
  }, { th: 0.005 }), m);
}

// Its steering wheel, where its driver's hands are (holds.js).
function wheelIn(add, type, o) {
  const { x = 0, y, z, r, tilt } = WHEELS[type];
  steering(add, at3(x, y, z, -tilt), r, o);
}

function car(id) {
  const v = base();
  const { body } = v;
  const madeOf = plain(v, lacquer(CARS[id % CARS.length], 0.25));
  v.wheels = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => wheelOn(body, sx * 0.44, 0.2, sz * 0.48, 0.2, 0.125, { key: 'car', madeOf, face: (add, o) => steelRim(add, o) }));
  kit(body, 'car', madeOf, (add) => {
    const two = both(add);
    add('paint', shell(carSkin, [-0.5, 0.15, -0.78], [0.5, 0.68, 0.78], 0.0205, { tint: carDark }));
    // Round where one sits, a roll of leather; carpet under it.
    const rim = [];
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * PI * 2;
      const [c, s] = [cos(a), sin(a)];
      const q = (abs(c) ** 5 + abs(s) ** 5) ** -0.2;
      rim.push([c * q * 0.332, 0.7, -0.14 + s * q * 0.327]);
    }
    add('tan', seam(carSkin, [...rim, rim[0], rim[1]], 0.0155, { proud: 0.002, per: 3, sides: 8 }), null, 0.75);
    // The gaps round its doors and lids, strips of chrome, handles, hinges.
    const lines = [[[0.5, 0.6, 0.165], [0.5, 0.45, 0.16], [0.5, 0.3, 0.14], [0.5, 0.262, 0.1], [0.5, 0.255, -0.1], [0.5, 0.3, -0.2], [0.5, 0.45, -0.315], [0.5, 0.6, -0.36]]];
    for (const s of [-1, 1]) {
      for (const l of lines) add('black', seam(carSkin, l.map(([x, y, z]) => [x * s, y, z]), 0.0032, { per: 5, proud: 0.0008, sides: 5 }));
      add('chrome', seam(carSkin, [[0.5 * s, 0.4, 0.27], [0.5 * s, 0.4, 0.1], [0.5 * s, 0.4, -0.12], [0.5 * s, 0.395, -0.27]], 0.0052, { proud: 0.004 }));
      // (A rolled edge round each wheel's arch.)
      for (const Z of [0.48, -0.48]) add('paint', seam(carSkin, arched(0.52 * s, 0.2, Z, 0.248), 0.0105, { per: 3, sides: 8, proud: 0.0005 }));
      add('black', seam(carSkin, [[0.24 * s, 0.7, 0.215], [0.22 * s, 0.7, 0.4], [0.19 * s, 0.7, 0.6], [0.14 * s, 0.66, 0.7]], 0.0028, { proud: 0.0006, sides: 5 }));
      add('black', seam(carSkin, [[0.23 * s, 0.7, -0.5], [0.21 * s, 0.7, -0.66], [0.17 * s, 0.62, -0.76]], 0.0028, { proud: 0.0006, sides: 5 }));
      for (let i = 0; i < 6; i++) add('paint', seam(carSkin, [[0.1 * s, 0.72, 0.3 + i * 0.035], [0.17 * s, 0.72, 0.3 + i * 0.035]], 0.0055, { proud: 0.0015 }));
    }
    add('black', seam(carSkin, [[-0.23, 0.72, -0.5], [0, 0.72, -0.5], [0.23, 0.72, -0.5]], 0.0028, { proud: 0.0006, sides: 5 }));
    add('chrome', seam(carSkin, [[0, 0.72, 0.22], [0, 0.72, 0.4], [0, 0.7, 0.58], [0, 0.62, 0.74]], 0.006, { proud: 0.003 }));
    two('chrome', slab(0.006, 0.008, 0.036), 0.438, 0.51, -0.245);
    two('chrome', pipe([[0.4, 0.6, 0.16], [0.435, 0.68, 0.15], [0.45, 0.715, 0.15]], 0.005), 0, 0, 0);
    two('chrome', turned([[0.0001, 0.02], [0.02, 0.014], [0.032, 0.0], [0.033, -0.004], [0.0001, -0.004]], 'z', 20), 0.455, 0.728, 0.148, 0, PI, 0);
    // The grille: a chrome ring, and bars down in it.
    add('chrome', hoopOf(0.17, 0.09, 0.07, 0.0115), at3(0, 0.405, 0.745, -0.1));
    for (let i = -6; i <= 6; i++) {
      const q = 0.088 * sqrt(max(0.1, 1 - (abs(i) / 7.2) ** 4));
      add('chrome', pipe([[i * 0.0235, 0.405 - q, 0.722], [i * 0.0235, 0.405, 0.738], [i * 0.0235, 0.405 + q, 0.716]], 0.0045, { sides: 6, per: 4 }));
    }
    // Bumpers bowed round its ends, with overriders.
    for (const [s, Z, y] of [[1, 0.805, 0.262], [-1, -0.812, 0.27]]) {
      const line = Array.from({ length: 25 }, (_, i) => {
        const x = (i / 12 - 1) * 0.43;
        return { p: [x, y, s * (abs(Z) - 0.5 * x * x - 0.9 * max(0, abs(x) - 0.36))], n: [x * 0.9, 0, s] };
      });
      add('chrome', band(line, Array.from({ length: 12 }, (_, i) => [cos((i / 6) * PI) * 0.03, sin((i / 6) * PI) * 0.011]), { across: [0, 1, 0] }));
      for (const q of [-1, 1]) {
        add('chrome', shell((x, py, z) => smax(capsule(x, py, z, [0, -0.034, 0], [0, 0.034, 0], 0.017), abs(x) - 0.013, 0.008), [-0.02, -0.055, -0.02], [0.02, 0.055, 0.02], 0.007), at3(q * 0.17, y, s * (abs(Z) - 0.004)));
        add('black', slab(0.012, 0.012, 0.045), at3(q * 0.2, y, s * (abs(Z) - 0.065)));
      }
    }
    for (const s of [-1, 1]) {
      headlamp(add, s * 0.285, 0.492, 0.752, 0.066);
      headlamp(add, s * 0.335, 0.375, 0.712, 0.021, { lens: 'amber' });
      headlamp(add, 0, 0, 0, 0.031, { lens: 'red', m: at3(s * 0.285, 0.455, -0.716, 0, PI) });
      headlamp(add, 0, 0, 0, 0.019, { lens: 'amber', m: at3(s * 0.285, 0.385, -0.722, 0, PI) });
    }
    // Inside: the panel with its dials, the wheel, a gear lever.
    add('wood', slab(0.29, 0.043, 0.008, 0.007), at3(0, 0.566, 0.158, 0.28));
    dial(add, -0.055, 0.572, 0.148, 0.032, -0.28);
    dial(add, 0.055, 0.572, 0.148, 0.032, -0.28, 1.6);
    dial(add, 0.155, 0.57, 0.148, 0.019, -0.28, 2.4);
    dial(add, -0.155, 0.57, 0.148, 0.019, -0.28, 1.1);
    wheelIn(add, 'car', { rim: 'wood' });
    add('black', pipe([[0, 0.69, 0.075], [0, 0.56, 0.18]], 0.012));
    add('chrome', pipe([[0.17, 0.3, 0.12], [0.165, 0.44, 0.08], [0.16, 0.475, 0.065]], 0.006));
    add('black', new THREE.SphereGeometry(0.0165, 14, 10), at3(0.16, 0.48, 0.063));
    windscreen(add, 0, 0.785, 0.165, 0.335, 0.125, 0.3);
    two('chrome', slab(0.012, 0.03, 0.016), 0.338, 0.662, 0.203, -0.3);
    for (const x of [-0.13, 0.13]) add('black', pipe([[x, 0.66, 0.222], [x + 0.04, 0.72, 0.2], [x + 0.1, 0.8, 0.178]], 0.0036, { sides: 5 }));
    // Its pipe, and pipes and beams underneath.
    add('chrome', pipe([[0.21, 0.19, -0.55], [0.21, 0.185, -0.7], [0.21, 0.178, -0.815]], 0.016, { sides: 12 }));
    add('black', new THREE.CircleGeometry(0.0125, 14), at3(0.21, 0.178, -0.8325, 0, PI));
    for (const z of [0.48, -0.48]) add('iron', pipe([[-0.36, 0.2, z], [0.36, 0.2, z]], 0.018));
    add('iron', slab(0.12, 0.03, 0.55, 0.02), at3(0, 0.165, 0));
    // The seat.
    add('tan', slab(0.3, 0.045, 0.24, 0.03), at3(0, 0.395, -0.175), 0.45);
  });
  v.seat = mesh(cushion(0.285, 0.045, 0.235), v.pad, 0, 0.46, -0.175);
  const back = mesh(cushion(0.285, 0.042, 0.175), v.pad, 0, 0.665, -0.42);
  back.rotation.x = PI / 2 - 0.13;
  body.add(v.seat, back);
  const text = `RI ${27 + (id % 60)}`;
  const front = plate(text, 0.15, 0.042);
  front.position.set(0, 0.262, 0.822);
  const rear = plate(text, 0.15, 0.042, '#e9c64a');
  rear.position.set(0, 0.385, -0.752);
  rear.rotation.y = PI;
  body.add(front, rear);
  return { ...v, height: 1, center: 0.5, pick: 0.75, shadow: 0.75, seen: 110 };
}

// Points round a wheel's arch, from just under its middle on either side.
const arched = (x, y, z, r, n = 15) => Array.from({ length: n }, (_, i) => [x, y + sin(-0.13 + (i / (n - 1)) * (PI + 0.26)) * r, z + cos(-0.13 + (i / (n - 1)) * (PI + 0.26)) * r]);
// A bumper bowed round an end: w its half width, s which end.
function bumper(add, w, y, z, s, { bow = 0.3, high = 0.03, what = 'chrome' } = {}) {
  const line = Array.from({ length: 25 }, (_, i) => {
    const x = (i / 12 - 1) * w;
    return { p: [x, y, s * (z - bow * x * x - 1.2 * max(0, abs(x) - w * 0.84))], n: [x * bow * 2, 0, s] };
  });
  add(what, band(line, Array.from({ length: 12 }, (_, i) => [cos((i / 6) * PI) * high, sin((i / 6) * PI) * 0.012]), { across: [0, 1, 0] }));
}
// A friend's seat (v.seatPads): its cushion's top at y, its back behind it.
const benchSeat = (v, x, y, z, w = 0.215, high = 0.17) => {
  const pad = friendPad(v);
  const back = mesh(cushion(w, 0.034, high), pad, x, y + high - 0.01, z - 0.245);
  back.rotation.x = PI / 2 - 0.1;
  v.body.add(mesh(cushion(w, 0.04, 0.215), pad, x, y - 0.05, z - 0.04), back);
};

// ------------------------------------------------------------------ bus

const BUSES = ['#c98f1c', '#8e1812', '#1b3f78', '#1c4d35'];
const busCabin = (x, y, z) => rbox(x, y, z, 0, 0.96, -0.12, 0.5, 0.4, 1.31, 0.1);
function busSkin(x, y, z) {
  const ax = abs(x);
  const wide = 0.588 - 0.05 * ss(0.9, 1.5, z) - 0.03 * ss(-1.2, -1.55, z) - 0.12 * (y - 0.5) ** 2;
  let d = smax(smax(ax - wide, y - 0.86 - 0.05 * ss(1.0, 1.3, z), 0.05), 0.24 - y, 0.05);
  d = smax(d, smax(z - 1.47 + 0.24 * x * x + 0.5 * max(0, y - 0.6) ** 2, -z - 1.51 + 0.2 * x * x + 0.3 * (y - 0.5) ** 2, 0.01), 0.1);
  for (const Z of [0.95, -0.95]) d = smin(d, arch(ax, y, z, 0.545, 0.26, Z, 0.345, 0.075), 0.06);
  for (const Z of [0.95, -0.95]) d = smax(d, -drumX(ax, y, z, 0.66, 0.26, Z, 0.292, 0.2, 0.02), 0.014);
  d = smax(d, -busCabin(x, y, z), 0.022);
  return smax(d, -rbox(x, y, z, 0, 0.55, 1.5, 0.19, 0.15, 0.09, 0.08), 0.02);
}
function busDark(x, y, z) {
  if (y < 0.26) return 0.1;
  if (busCabin(x, y, z) < 0.004 && y < 0.83) return [0.1, 0.09, 0.085];
  if (rbox(x, y, z, 0, 0.55, 1.5, 0.19, 0.15, 0.09, 0.08) < 0.003) return 0.02;
  for (const Z of [0.95, -0.95]) if (abs(x) < 0.55 && drumX(abs(x), y, z, 0.66, 0.26, Z, 0.292, 0.2, 0.02) < 0.002) return 0.05;
  return 1;
}

function bus(id) {
  const v = base();
  const { body } = v;
  const madeOf = plain(v, lacquer(BUSES[id % BUSES.length], 0.12), { brass: stuff('#c9983f', 'gilt'), sack: stuff('#e7dfc9', 'cloth') });
  v.wheels = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => wheelOn(body, sx * 0.555, 0.26, sz * 0.95, 0.26, 0.15, { key: 'bus', madeOf, face: (add, o) => steelRim(add, o, { holes: 10, nuts: 8, dish: 0.45, capR: 0.34 }) }));
  kit(body, 'bus', madeOf, (add) => {
    add('paint', shell(busSkin, [-0.65, 0.22, -1.53], [0.65, 0.93, 1.49], 0.03, { tint: busDark }));
    for (const s of [-1, 1]) {
      // A band of cream along its sides, edged with chrome.
      add('cream', laid(busSkin, 60, 5, (u, q) => [s * 0.62, 0.665 + 0.095 * (s > 0 ? 1 - q : q), -1.36 + u * 2.62], { proud: 0.003 }));
      for (const y of [0.662, 0.763]) add('chrome', seam(busSkin, [[s * 0.62, y, -1.37], [s * 0.62, y, 0], [s * 0.62, y, 1.27]], 0.006, { proud: 0.004, per: 24 }));
      for (const Z of [0.95, -0.95]) add('paint', seam(busSkin, arched(0.66 * s, 0.26, Z, 0.304), 0.012, { per: 3, sides: 8, proud: 0.0005 }));
      // Its door, and the step up to it.
      add('black', seam(busSkin, [[s * 0.62, 0.84, 0.56], [s * 0.62, 0.5, 0.56], [s * 0.62, 0.32, 0.53], [s * 0.62, 0.3, 0.45], [s * 0.62, 0.3, 0.2], [s * 0.62, 0.32, 0.12], [s * 0.62, 0.5, 0.09], [s * 0.62, 0.84, 0.09]], 0.0036, { per: 8, proud: 0.0008, sides: 5 }));
      add('chrome', slab(0.007, 0.009, 0.042), at3(s * 0.592, 0.6, 0.18));
      add('alloy', slab(0.05, 0.01, 0.2), at3(s * 0.6, 0.235, 0.33));
      headlamp(add, s * 0.375, 0.605, 1.462, 0.088);
      headlamp(add, s * 0.455, 0.44, 1.42, 0.024, { lens: 'amber' });
      headlamp(add, 0, 0, 0, 0.034, { lens: 'red', m: at3(s * 0.47, 0.61, -1.472, 0, PI) });
      headlamp(add, 0, 0, 0, 0.024, { lens: 'amber', m: at3(s * 0.47, 0.5, -1.476, 0, PI) });
      add('chrome', pipe([[s * 0.52, 0.93, 1.2], [s * 0.6, 0.98, 1.23], [s * 0.63, 1.02, 1.23]], 0.006));
      add('chrome', turned([[0.0001, 0.02], [0.03, 0.014], [0.048, 0.0], [0.05, -0.004], [0.0001, -0.004]], 'z', 22), at3(s * 0.635, 1.05, 1.225, 0, PI));
    }
    // Round the top of its sides, a rail of chrome on a roll of leather.
    const rim = [];
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * PI * 2;
      const [c, s] = [cos(a), sin(a)];
      const q = (abs(c) ** 14 + abs(s) ** 14) ** (-1 / 14);
      rim.push([c * q * 0.512, 0.96, -0.12 + s * q * 1.322]);
    }
    add('tan', seam(busSkin, [...rim, rim[0], rim[1]], 0.02, { proud: 0.001, per: 3, sides: 8 }), null, 0.75);
    // The grille, tall, with its bars, and a badge over it.
    add('chrome', hoopOf(0.195, 0.155, 0.085, 0.014), at3(0, 0.55, 1.452, -0.04));
    for (let i = -7; i <= 7; i++) {
      const q = 0.152 * sqrt(max(0.1, 1 - (abs(i) / 8.4) ** 5));
      add('chrome', pipe([[i * 0.0235, 0.55 - q, 1.425], [i * 0.0235, 0.55, 1.442], [i * 0.0235, 0.55 + q, 1.42]], 0.005, { sides: 6, per: 4 }));
    }
    add('chrome', turned([[0.0001, 0.012], [0.028, 0.008], [0.034, 0], [0.034, -0.01]], 'z', 24), at3(0, 0.735, 1.47));
    bumper(add, 0.55, 0.33, 1.52, 1, { high: 0.036, bow: 0.2 });
    bumper(add, 0.55, 0.33, 1.56, -1, { high: 0.036, bow: 0.18 });
    for (const s of [-1, 1]) for (const e of [1.46, -1.5]) add('black', slab(0.016, 0.014, 0.05), at3(s * 0.25, 0.33, e));
    windscreen(add, 0, 1.075, 1.235, 0.5, 0.165, 0.16, 0.06, 0.011);
    add('chrome', slab(0.006, 0.16, 0.006), at3(0, 1.075, 1.236, -0.16));
    for (const x of [-0.3, 0.14]) add('black', pipe([[x, 0.92, 1.275], [x + 0.06, 1.0, 1.258], [x + 0.13, 1.1, 1.242]], 0.0042, { sides: 5 }));
    // The driver's: a panel of dials, the wheel, a brake.
    add('wood', slab(0.44, 0.045, 0.01, 0.008), at3(0, 0.83, 1.19, 0.25));
    for (const [x, r, t] of [[-0.07, 0.036, 0.6], [0.07, 0.036, 1.7], [0.18, 0.021, 2.4], [-0.18, 0.021, 1.1]]) dial(add, x, 0.835, 1.178, r, -0.25, t);
    wheelIn(add, 'bus', { rim: 'black' });
    add('black', pipe([[0, 0.81, 1.055], [0, 0.6, 1.16]], 0.014));
    add('chrome', pipe([[0.24, 0.57, 1.0], [0.24, 0.74, 0.96], [0.24, 0.8, 0.94]], 0.009));
    add('black', new THREE.SphereGeometry(0.02, 14, 10), at3(0.24, 0.81, 0.937));
    // Planks down its middle; under each seat, a box of wood.
    for (let i = 0; i < 5; i++) add('wood', slab(0.085, 0.006, 1.28), at3(-0.36 + i * 0.18, 0.563, -0.12), 0.75);
    add('tan', slab(0.24, 0.03, 0.23, 0.02), at3(0, 0.55, 0.8), 0.5);
    for (const z of [0.2, -0.45, -1.1]) {
      for (const x of [-0.3, 0.3]) {
        add('black', pipe([[x - 0.18, 0.56, z - 0.2], [x - 0.18, 0.585, z - 0.2]], 0.012));
        add('tan', slab(0.2, 0.012, 0.2), at3(x, 0.562, z - 0.04), 0.4);
        // A rail to hold on to along the top of its back.
        add('chrome', pipe([[x - 0.19, 0.8, z - 0.285], [x - 0.185, 0.93, z - 0.305], [x - 0.12, 0.965, z - 0.312], [x + 0.12, 0.965, z - 0.312], [x + 0.185, 0.93, z - 0.305], [x + 0.19, 0.8, z - 0.285]], 0.0095));
      }
    }
    // The bell on its post, at the back.
    add('chrome', pipe([[0.5, 0.86, -1.43], [0.5, 1.4, -1.43], [0.47, 1.45, -1.43], [0.42, 1.45, -1.43]], 0.012));
    add('brass', turned([[0.0001, 0.055], [0.02, 0.05], [0.032, 0.03], [0.038, 0], [0.056, -0.03], [0.058, -0.036], [0.05, -0.034], [0.0001, -0.02]], 'y', 28), at3(0.42, 1.385, -1.43));
    add('brass', new THREE.SphereGeometry(0.011, 10, 8), at3(0.42, 1.347, -1.43));
    add('sack', pipe([[0.42, 1.345, -1.43], [0.42, 1.28, -1.425], [0.422, 1.22, -1.43]], 0.004));
    for (const z of [0.95, -0.95]) add('iron', pipe([[-0.46, 0.26, z], [0.46, 0.26, z]], 0.026));
    add('iron', slab(0.16, 0.04, 1.2, 0.02), at3(0, 0.22, 0));
    add('chrome', pipe([[0.36, 0.23, -1.2], [0.36, 0.215, -1.4], [0.36, 0.21, -1.57]], 0.021, { sides: 12 }));
  });
  v.seat = mesh(cushion(0.235, 0.045, 0.235), v.pad, 0, 0.577, 0.8);
  const back = mesh(cushion(0.235, 0.038, 0.19), v.pad, 0, 0.785, 0.56);
  back.rotation.x = PI / 2 - 0.1;
  body.add(v.seat, back);
  for (const z of [0.2, -0.45, -1.1]) for (const x of [-0.3, 0.3]) benchSeat(v, x, 0.62, z);
  const sign = plate('ISLAND TOUR', 0.42, 0.06, '#f1ead6');
  sign.position.set(0, 0.875, 1.425);
  sign.rotation.x = -0.35;
  const text = `RI ${50 + (id % 40)}`;
  const front = plate(text, 0.19, 0.05);
  front.position.set(0, 0.33, 1.538);
  const rear = plate(text, 0.19, 0.05, '#e9c64a');
  rear.position.set(0, 0.5, -1.512);
  rear.rotation.y = PI;
  body.add(sign, front, rear);
  return { ...v, height: 1.3, center: 0.6, pick: 1.2, shadow: 1.25, seen: 120 };
}

// ---------------------------------------------------------------- go-kart

const KARTS = ['#a8160f', '#17408c', '#d79c12', '#1c6a3a', '#c4540f', '#54307c'];
const kartInside = (x, y, z) => smax(rbox(x, y, z, 0, 0.17, 0.26, 0.15, 0.17, 0.32, 0.05), y - 0.35 + 0.21 * ss(0.22, 0.74, z) + 1.1 * x * x, 0.02);
const kartNose = (x, y, z) => {
  const ax = abs(x);
  let d = smax(ax - 0.17 - 0.1 * ss(0.36, 0.7, z), y - 0.375 + 0.21 * ss(0.22, 0.74, z) + 1.1 * x * x, 0.07);
  d = smax(d, smax(0.085 - y, z - 0.735 + 1.1 * x * x, 0.04), 0.05);
  d = smax(d, 0.235 - z, 0.02);
  return smax(d, -kartInside(x, y, z), 0.01);
};
const kartPod = (x, y, z) => {
  const ax = abs(x);
  let d = smax(rbox(ax, y, z, 0.345, 0.165, 0.0, 0.083, 0.085, 0.27, 0.05), y - 0.26 + 0.16 * ss(0.05, 0.3, z) + 0.05 * ss(-0.12, -0.3, z), 0.04);
  // (A mouth in front, for the air.)
  d = smax(d, -rbox(ax, y, z, 0.345, 0.135, 0.27, 0.05, 0.028, 0.08, 0.025), 0.01);
  return d;
};

function kart(id) {
  const v = base({ seat: '#26262b' });
  const { body } = v;
  const madeOf = plain(v, lacquer(KARTS[id % KARTS.length]), { tube: alloy('#8f959b', 0.3), tank: stuff('#e8e2cc', 'pearl'), suit: stuff('#e6e3da', 'twill') });
  const spokes = (add, { w, bore, out }) => {
    const X = (list) => turned(list.map(([r, x]) => [r, out * x]), 'x', 36);
    add('alloy', X([[bore * 0.95, -w * 0.4], [bore * 1.03, -w * 0.4], [bore * 1.03, w * 0.42], [bore * 0.99, w * 0.44], [bore * 0.88, w * 0.36], [bore * 0.86, w * 0.1], [bore * 0.84, -w * 0.3]]));
    add('alloy', X([[bore * 0.86, -w * 0.18], [bore * 0.86, -w * 0.1], [0.0001, -w * 0.1]]), null, 0.2);
    for (let i = 0; i < 5; i++) add('alloy', slab(w * 0.05, bore * 0.4, bore * 0.11), at3(out * w * 0.2, cos((i / 5) * PI * 2) * bore * 0.5, sin((i / 5) * PI * 2) * bore * 0.5, (i / 5) * PI * 2));
    add('chrome', X([[bore * 0.24, 0], [bore * 0.24, w * 0.3], [bore * 0.17, w * 0.36], [0.0001, w * 0.37]]));
  };
  v.wheels = [[-1, 0.5, 0.15, 0.13], [1, 0.5, 0.15, 0.13], [-1, -0.48, 0.175, 0.19], [1, -0.48, 0.175, 0.19]].map(([sx, z, r, w]) => wheelOn(body, sx * (z > 0 ? 0.42 : 0.41), r, z, r, w, { key: 'kart', tread: 'slick', bore: r * 0.52, madeOf, face: spokes }));
  kit(body, 'kart', madeOf, (add) => {
    add('paint', shell(kartNose, [-0.29, 0.08, 0.23], [0.29, 0.39, 0.74], 0.016, { tint: (x, y, z) => (kartInside(x, y, z) < 0.003 ? 0.08 : 1) }));
    add('paint', shell(kartPod, [-0.44, 0.07, -0.28], [0.44, 0.27, 0.28], 0.016, { tint: (x, y, z) => (rbox(abs(x), y, z, 0.345, 0.135, 0.27, 0.05, 0.028, 0.08, 0.025) < 0.002 ? 0.03 : 1) }));
    // Stripes over the nose and along the pods.
    for (const s of [-1, 1]) {
      add('white', laid(kartNose, 16, 2, (u, q) => [s * 0.075 + (q - 0.5) * 0.026, 0.5 - u * 0.2, 0.25 + u * 0.45], { proud: 0.0018 }));
      add('white', laid(kartPod, 16, 2, (u, q) => [s * 0.46, 0.175 + (s > 0 ? 0.5 - q : q - 0.5) * 0.026, -0.2 + u * 0.36], { proud: 0.0018 }));
    }
    // Its frame of steel pipe, a tray for a floor, and the bars round it.
    for (const s of [-1, 1]) {
      add('tube', pipe([[s * 0.13, 0.1, 0.66], [s * 0.17, 0.095, 0.4], [s * 0.21, 0.095, 0.1], [s * 0.22, 0.095, -0.3], [s * 0.19, 0.11, -0.62]], 0.014));
      add('tube', pipe([[s * 0.2, 0.11, -0.62], [s * 0.3, 0.13, -0.7], [s * 0.34, 0.16, -0.715]], 0.012));
      add('tube', pipe([[s * 0.24, 0.1, 0.46], [s * 0.36, 0.15, 0.5]], 0.012));
    }
    add('tube', pipe([[-0.34, 0.16, -0.715], [-0.2, 0.2, -0.735], [0, 0.21, -0.74], [0.2, 0.2, -0.735], [0.34, 0.16, -0.715]], 0.014));
    add('tube', pipe([[-0.22, 0.095, -0.3], [0.22, 0.095, -0.3]], 0.013));
    add('tube', pipe([[-0.34, 0.175, -0.48], [0.34, 0.175, -0.48]], 0.017));
    add('alloy', slab(0.19, 0.005, 0.33), at3(0, 0.083, 0.22));
    // A tank, pedals, and a disc for the brake on its axle.
    add('tank', shell((x, y, z) => rbox(x, y, z, 0, 0.145, 0.13, 0.065, 0.05, 0.06, 0.025), [-0.07, 0.09, 0.06], [0.07, 0.2, 0.2], 0.012));
    add('black', turned([[0.0001, 0.012], [0.018, 0.01], [0.018, -0.01]], 'y', 18), at3(0, 0.205, 0.13));
    for (const s of [-1, 1]) add('alloy', slab(0.028, 0.045, 0.006), at3(s * 0.08, 0.17, 0.46, -0.4));
    add('iron', turned([[0.03, 0.004], [0.075, 0.004], [0.075, -0.004], [0.03, -0.004]], 'x', 30), at3(-0.2, 0.175, -0.48));
    // The engine beside the seat: fins, a pot of a silencer, a chain cover.
    for (let i = 0; i < 7; i++) add('alloy', slab(0.05 - abs(i - 3) * 0.002, 0.0035, 0.056), at3(0.235, 0.2 + i * 0.017, -0.33));
    add('alloy', slab(0.042, 0.055, 0.048, 0.012), at3(0.235, 0.17, -0.33), 0.75);
    add('black', slab(0.03, 0.014, 0.03), at3(0.235, 0.325, -0.33));
    add('alloy', pipe([[0.24, 0.24, -0.39], [0.24, 0.25, -0.5], [0.2, 0.26, -0.58]], 0.014));
    add('alloy', turned([[0.0001, 0.085], [0.03, 0.08], [0.036, 0.06], [0.036, -0.06], [0.03, -0.08], [0.0001, -0.085]], 'x', 24), at3(0.13, 0.265, -0.6));
    add('black', slab(0.007, 0.028, 0.1, 0.006), at3(0.285, 0.185, -0.41));
    // A shell of a seat, padded.
    add('black', shell((x, y, z) => {
      const [c, s] = [cos(0.2), sin(0.2)];
      const [q, w] = [(y - 0.2) * c - (z + 0.42) * s, (y - 0.2) * s + (z + 0.42) * c];
      const d = smin(rbox(x, y, z, 0, 0.18, -0.24, 0.205, 0.075, 0.21, 0.06), rbox(x, q, w, 0, 0.17, 0, 0.2, 0.24, 0.055, 0.05), 0.07);
      return smin(d, rbox(abs(x), q, w, 0.185, 0.13, 0.06, 0.025, 0.15, 0.09, 0.024), 0.03);
    }, [-0.24, 0.1, -0.56], [0.24, 0.6, -0.02], 0.017));
    wheelIn(add, 'kart', { spoke: 'alloy' });
    add('tube', pipe([[0, 0.455, 0.08], [0, 0.24, 0.3], [0, 0.13, 0.42]], 0.0095));
  });
  v.seat = mesh(cushion(0.165, 0.03, 0.16, { pleat: 0.05 }), v.pad, 0, 0.255, -0.215);
  const back = mesh(cushion(0.155, 0.026, 0.155, { pleat: 0.05 }), v.pad, 0, 0.42, -0.405);
  back.rotation.x = PI / 2 - 0.2;
  body.add(v.seat, back);
  const n = `${(id * 7 + 3) % 90}`;
  const front = plate(n, 0.105, 0.085);
  front.position.set(0, 0.285, 0.545);
  front.rotation.x = -0.93;
  body.add(front);
  for (const s of [-1, 1]) {
    const side = plate(n, 0.1, 0.075);
    side.position.set(s * 0.431, 0.172, -0.06);
    side.rotation.y = (s * PI) / 2;
    body.add(side);
  }
  v.robot = driver(madeOf);
  body.add(v.robot);
  return { ...v, height: 0.75, center: 0.35, pick: 0.6, shadow: 0.7, seen: 110 };
}

// The computer's driver, at a kart's wheel while it races: somebody in
// overalls, gloves and a helmet with its visor down.
function driver(madeOf) {
  const g = new THREE.Group();
  const { y, z, r } = WHEELS.kart;
  kit(g, 'kart-driver', { ...madeOf, visor: chrome() }, (add) => {
    add('suit', shell((x, py, pz) => {
      const ax = abs(x);
      let d = smin(rbox(x, py, pz, 0, 0.5, -0.27, 0.115, 0.17, 0.07, 0.065), capsule(ax, py, pz, [0.06, 0.31, -0.22], [0.09, 0.36, 0.06], 0.062), 0.05);
      d = smin(d, capsule(ax, py, pz, [0.1, 0.35, 0.08], [0.09, 0.2, 0.3], 0.048), 0.03);
      d = smin(d, capsule(ax, py, pz, [0.135, 0.61, -0.26], [0.185, 0.47, -0.14], 0.042), 0.04);
      return smin(d, capsule(ax, py, pz, [0.185, 0.47, -0.14], [0.1, 0.5, 0.035], 0.034), 0.03);
    }, [-0.25, 0.16, -0.36], [0.25, 0.7, 0.36], 0.02));
    for (const s of [-1, 1]) {
      add('black', new THREE.SphereGeometry(0.036, 14, 10), at3(s * r * 0.86, y + r * 0.3, z - 0.005));
      add('black', slab(0.038, 0.032, 0.07, 0.024), at3(s * 0.09, 0.185, 0.35, -0.4));
    }
    const helmet = (x, py, pz) => smax(smin(sqrt(x * x * 1.12 + (py - 0.82) ** 2 + (pz + 0.24) ** 2 * 0.86) - 0.125, rbox(x, py, pz, 0, 0.755, -0.16, 0.07, 0.045, 0.06, 0.04), 0.05), 0.69 - py, 0.02);
    add('paint', shell(helmet, [-0.14, 0.68, -0.4], [0.14, 0.96, -0.08], 0.0125));
    add('visor', laid(helmet, 18, 6, (u, q) => [sin((u * 2 - 1) * 1.25) * 0.14, 0.8 + (q - 0.5) * 0.075, -0.24 + cos((u * 2 - 1) * 1.25) * 0.16], { proud: 0.0045 }), null, [0.16, 0.2, 0.26]);
    add('white', laid(helmet, 26, 2, (u, q) => [(q - 0.5) * 0.04, 0.82 + sin(0.62 + u * 2.2) * 0.14, -0.24 + cos(0.62 + u * 2.2) * 0.15], { proud: 0.002 }));
  });
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------- mower

const MOWERS = ['#a61a12', '#1f6b2c', '#1d4a8c', '#c4590f'];
const mowerHood = (x, y, z) => {
  const ax = abs(x);
  let d = smax(ax - 0.165 - 0.02 * ss(0.5, 0.1, z), y - 0.7 + 0.13 * ss(0.1, 0.62, z) + 0.9 * x * x, 0.06);
  d = smax(d, smax(0.3 - y, z - 0.6 + 0.9 * x * x + 0.35 * max(0, y - 0.5) ** 2, 0.02), 0.06);
  return smax(d, 0.06 - z, 0.015);
};
const mowerTail = (x, y, z) => {
  const ax = abs(x);
  // A pan for the seat, and a guard over each big wheel.
  let d = rbox(x, y, z, 0, 0.5, -0.36, 0.23, 0.11, 0.4, 0.05);
  d = smin(d, smax(smax(drumX(ax, y, z, 0.335, 0.24, -0.5, 0.31, 0.115, 0.035), 0.4 - y, 0.02), -drumX(ax, y, z, 0.36, 0.24, -0.5, 0.272, 0.13, 0.02), 0.012), 0.045);
  return smax(d, -drumX(ax, y, z, 0.36, 0.24, -0.5, 0.272, 0.13, 0.02), 0.012);
};
const mowerDeck = (x, y, z) => {
  const ax = abs(x);
  let d = smin(drumY(ax, y, z, 0.225, 0.2, 0.6, 0.245, 0.06, 0.035), drumY(ax, y, z, 0.225, 0.25, 0.6, 0.1, 0.06, 0.03), 0.04);
  d = smin(d, rbox(x, y, z, 0, 0.2, 0.62, 0.25, 0.06, 0.2, 0.035), 0.03);
  return smax(d, -smin(drumY(ax, y, z, 0.225, 0.14, 0.6, 0.225, 0.08, 0.02), rbox(x, y, z, 0, 0.14, 0.62, 0.23, 0.08, 0.18, 0.02), 0.02), 0.01);
};

function mower(id) {
  const v = base({ seat: '#2b2b2e' });
  const { body } = v;
  const madeOf = plain(v, lacquer(MOWERS[id % MOWERS.length]), { bag: stuff('#2c322c', 'twill'), hay: stuff('#6f8f3a', 'straw'), flag: stuff('#d8570f', 'cloth'), rim: lacquer('#e0b83a') });
  const hub = (add, o) => steelRim(add, o, { holes: 0, nuts: 5, dish: 0.6, capR: 0.26, cap: 'alloy' });
  v.wheels = [-1, 1].map((s) => wheelOn(body, s * 0.355, 0.24, -0.5, 0.24, 0.175, { key: 'mower', tread: 'turf', bore: 0.125, madeOf, face: hub }));
  // (The little ones in front are turned by what steers them: v.steer.)
  v.steer = [-1, 1].map((s) => {
    const w = wheelOn(body, s * 0.275, 0.13, 0.27, 0.13, 0.1, { key: 'mower', tread: 'turf', bore: 0.065, madeOf, face: hub });
    return w;
  });
  kit(body, 'mower', madeOf, (add) => {
    add('paint', shell(mowerHood, [-0.19, 0.29, 0.05], [0.19, 0.71, 0.61], 0.0175));
    add('paint', shell(mowerTail, [-0.46, 0.38, -0.82], [0.46, 0.62, 0.05], 0.0195, { tint: (x, y, z) => (drumX(abs(x), y, z, 0.36, 0.24, -0.5, 0.272, 0.13, 0.02) < 0.003 && y < 0.5 ? 0.12 : 1) }));
    add('paint', shell(mowerDeck, [-0.49, 0.12, 0.33], [0.49, 0.33, 0.86], 0.018, { tint: (x, y) => (y < 0.17 ? 0.3 : 1) }));
    // Its grille and lamps, and louvres down the sides of its bonnet.
    for (let i = 0; i < 6; i++) add('black', laid(mowerHood, 10, 1, (u, q) => [(u * 2 - 1) * 0.105, 0.35 + i * 0.021 + q * 0.012, 0.65], { proud: 0.0015 }));
    for (const s of [-1, 1]) {
      headlamp(add, s * 0.095, 0.52, 0.572, 0.036, { ring: 'black' });
      for (let i = 0; i < 6; i++) add('black', laid(mowerHood, 2, 6, (u, q) => [s * 0.25, 0.42 + q * 0.13, 0.2 + i * 0.034 + (s > 0 ? 1 - u : u) * 0.013], { proud: 0.0015 }));
      add('white', laid(mowerHood, 22, 2, (u, q) => [s * 0.25, 0.6 - u * 0.05 + (s > 0 ? 1 - q : q) * 0.02, 0.1 + u * 0.4], { proud: 0.0018 }));
      add('black', slab(0.075, 0.008, 0.17, 0.006), at3(s * 0.25, 0.315, 0.05));
      add('iron', pipe([[s * 0.275, 0.13, 0.27], [s * 0.19, 0.17, 0.27], [s * 0.1, 0.2, 0.27]], 0.017));
      headlamp(add, 0, 0, 0, 0.022, { lens: 'red', ring: 'black', m: at3(s * 0.33, 0.45, -0.79, 0, PI) });
      // Arms out to the deck, and the wheels it runs along on.
      add('iron', slab(0.012, 0.012, 0.2, 0.005), at3(s * 0.16, 0.27, 0.42, 0.1));
      add('rubber', turned([[0.0001, 0.022], [0.035, 0.022], [0.042, 0.012], [0.042, -0.012], [0.035, -0.022], [0.0001, -0.022]], 'x', 24), at3(s * 0.44, 0.045, 0.83));
      add('iron', pipe([[s * 0.415, 0.045, 0.83], [s * 0.41, 0.13, 0.82], [s * 0.4, 0.22, 0.78]], 0.009));
    }
    // Where the grass is thrown out.
    add('black', shell((x, y, z) => rbox(x, y, z + 0.3 * (x - 0.48), 0.52, 0.19 - 0.25 * (x - 0.46), 0.56, 0.07, 0.045, 0.11, 0.015), [0.44, 0.1, 0.4], [0.6, 0.26, 0.74], 0.016, { mirrored: false }));
    // The seat's pedestal and arms, the wheel on its column.
    add('black', shell((x, y, z) => smin(rbox(x, y, z, 0, 0.67, -0.2, 0.23, 0.045, 0.2, 0.04), rbox(x, y, z, 0, 0.86, -0.4, 0.215, 0.2, 0.04, 0.035), 0.05), [-0.24, 0.6, -0.46], [0.24, 1.08, 0.02], 0.02));
    add('alloy', slab(0.1, 0.03, 0.1), at3(0, 0.62, -0.2), 0.5);
    wheelIn(add, 'mower', { spoke: 'black' });
    add('black', pipe([[0, 0.965, 0.045], [0, 0.8, 0.12], [0, 0.68, 0.17]], 0.018, { r1: 0.04 }));
    add('black', slab(0.16, 0.055, 0.03, 0.02), at3(0, 0.71, 0.1, -0.5));
    dial(add, 0.09, 0.735, 0.078, 0.021, 0.5);
    dial(add, -0.09, 0.735, 0.078, 0.021, 0.5, 1.8);
    add('black', pipe([[0.255, 0.58, -0.1], [0.265, 0.72, -0.12]], 0.007));
    add('red', new THREE.SphereGeometry(0.018, 14, 10), at3(0.266, 0.735, -0.122));
    // The bag behind, on its frame, full nearly to the brim.
    add('bag', shell((x, y, z) => {
      const d = rbox(x, y, z, 0, 0.7, -0.93, 0.27 - 0.03 * ss(0.8, 0.5, y), 0.21, 0.13, 0.045) - 0.012 * (1 - ((y - 0.7) / 0.21) ** 2);
      return smax(d, -rbox(x, y, z, 0, 0.93, -0.93, 0.245, 0.06, 0.108, 0.03), 0.008);
    }, [-0.29, 0.48, -1.08], [0.29, 0.92, -0.78], 0.019, { tint: (x, y, z) => 1 - 0.25 * ss(0.6, 0.2, abs(sin(x * 14 + z * 9) * cos(y * 11))) }));
    add('hay', shell((x, y, z) => rbox(x, y, z, 0, 0.84, -0.93, 0.24, 0.05, 0.1, 0.03) - 0.016 * sin(x * 31 + 1) * cos(z * 43) - 0.007 * sin(x * 90 + z * 70), [-0.26, 0.78, -1.06], [0.26, 0.92, -0.8], 0.017));
    add('tube', hoopOf(0.268, 0.128, 0.05, 0.009), at3(0, 0.905, -0.93, PI / 2));
    for (const s of [-1, 1]) add('tube', pipe([[s * 0.2, 0.905, -0.8], [s * 0.2, 0.72, -0.76], [s * 0.18, 0.58, -0.7]], 0.009));
    add('tube', pipe([[0.24, 0.62, -0.78], [0.25, 1.1, -0.8], [0.262, 1.56, -0.83]], 0.0035, { sides: 6 }));
    add('flag', sheet(10, 6, (u, q) => [0.262 + 0.02 * sin(u * 5) * u, 1.55 - (q - 0.5) * 0.13 * (1 - u * 0.9) - 0.065, -0.835 - u * 0.2], { th: 0.003 }));
  });
  v.seat = mesh(cushion(0.2, 0.036, 0.175, { pleat: 0.09 }), v.pad, 0, 0.752, -0.2);
  const back = mesh(cushion(0.19, 0.032, 0.17, { pleat: 0.09 }), v.pad, 0, 0.9, -0.355);
  back.rotation.x = PI / 2 - 0.06;
  body.add(v.seat, back);
  // On top of the deck, what drives its blades, round and round.
  const blade = new THREE.Group();
  blade.position.set(0.225, 0.325, 0.6);
  kit(blade, 'mower-pulley', madeOf, (add) => {
    add('iron', turned([[0.0001, 0.02], [0.02, 0.018], [0.022, 0.008], [0.07, 0.008], [0.062, 0], [0.07, -0.008], [0.0001, -0.01]], 'y', 28));
    for (let i = 0; i < 4; i++) add('black', new THREE.SphereGeometry(0.011, 8, 6), at3(cos((i * PI) / 2) * 0.042, 0.006, sin((i * PI) / 2) * 0.042, 0, 0, 0, [1, 0.35, 1]));
  });
  body.add(blade);
  v.blade = blade;
  return { ...v, height: 1.55, center: 0.5, pick: 0.8, shadow: 0.8, seen: 90 };
}

// ----------------------------------------------------------------- boats

const STRIPES = ['#a3180f', '#17408c', '#0f7a6d', '#55307c', '#c4570f'];
// Its colour here and there, in light as it is: varnished wood, and paint.
const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const WOODY = lin('#8a4a22');
const PAINTED = lin('#e9e4d6');

// How wide a hull is at height y, z along it: { half (its beam, by how far
// from stern to bow), keel, chine and sheer (how high each is there) }.
function beamAt(h, t, y) {
  const [b, keel, chine, sheer] = [h.half(t), h.keel(t), h.chine(t), h.sheer(t)];
  if (y < chine) return b * 0.86 * max(0, (y - keel) / (chine - keel)) ** 0.8;
  return b * (0.86 + 0.14 * min(1, (y - chine) / (sheer - chine)) ** 0.7);
}
const hullOf = (h) => (x, y, z) => {
  const t = max(0, min(1, (z - h.stern) / (h.bow - h.stern)));
  const side = (abs(x) - beamAt(h, t, y)) * 0.86;
  let d = smax(side, y - h.sheer(t) - h.camber * (1 - (x / 0.6) ** 2), 0.025);
  d = smax(d, (h.keel(t) - y) * 0.8, 0.03);
  return smax(d, max(h.stern - z + 0.1 * (y - 0.1), z - h.bow), 0.02);
};

const LAUNCH = {
  stern: -0.98, bow: 1.12, camber: 0.028,
  half: (t) => 0.55 * (1 - max(0, (t - 0.4) / 0.6) ** 2.3) - 0.1 * max(0, (0.4 - t) / 0.4) ** 2,
  keel: (t) => -0.25 + 0.02 * (1 - t) + 0.34 * ss(0.62, 1, t) ** 2,
  chine: (t) => -0.075 + 0.2 * ss(0.45, 1, t),
  sheer: (t) => 0.195 + 0.13 * ss(0.3, 1, t) ** 1.5,
};
const launchHull = hullOf(LAUNCH);
const launchPit = (x, y, z) => rbox(x, y, z, 0, 0.34, -0.13, 0.345, 0.235, 0.42, 0.09);
const launchSkin = (x, y, z) => smax(launchHull(x, y, z), -launchPit(x, y, z), 0.016);

// A flag flying aft from the top of its staff, in a group that turns there.
function flagOn(body, x, y, z, w, h, colors) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  kit(g, `flag|${w}|${h}|${colors.join()}`, { cloth: stuff('#ffffff', 'cloth') }, (add) => {
    add('cloth', sheet(18, 8, (u, v) => [0.03 * sin(u * 7.5) * u, (0.5 - v) * h - 0.02 * u * u, -u * w], { th: 0.002, tint: (u, v) => lin(colors[Math.min(colors.length - 1, Math.floor(v * colors.length))]) }));
  });
  body.add(g);
  return g;
}

// A propeller turning about z, r round, with so many blades.
function screw(parent, x, y, z, r, madeOf, blades = 3) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  kit(g, `screw|${r}|${blades}`, madeOf, (add) => {
    add('brass', turned([[0.0001, 0.42], [0.14, 0.3], [0.2, 0.05], [0.2, -0.3], [0.0001, -0.34]].map(([a, b]) => [a * r, b * r]), 'z', 18));
    for (let i = 0; i < blades; i++) {
      add('brass', sheet(8, 8, (u, v) => {
        const q = 0.15 + v * 0.85;
        const w = (u - 0.5) * 0.85 * sin(min(1, v * 0.86 + 0.14) * PI) ** 0.6;
        const a = 0.95 - v * 0.45;
        return [w * cos(a) * r, q * r, w * sin(a) * r];
      }, { th: r * 0.04 }), at3(0, 0, 0, 0, 0, (i / blades) * PI * 2));
    }
  });
  parent.add(g);
  return g;
}

function boat(id) {
  const v = base({ seat: '#d9cbb0' });
  const { body } = v;
  const colour = STRIPES[id % STRIPES.length];
  const madeOf = plain(v, lacquer(colour), { hull: varnish('#ffffff'), deckwood: varnish('#9a5a2c'), brass: stuff('#c9983f', 'gilt'), green: stuff('#0d8a4a', 'gem', { emissive: '#17e07a', emissiveIntensity: 0.4 }) });
  const [hull, ...rest] = kit(body, 'boat', madeOf, (add) => {
    // Varnished above the water, painted below it.
    add('hull', shell(launchSkin, [-0.56, -0.26, -1.0], [0.56, 0.36, 1.12], 0.024, { tint: (x, y, z) => {
      if (launchPit(x, y, z) < 0.004 && y < 0.2) return y < 0.12 ? [0.2, 0.1, 0.05] : [0.17, 0.075, 0.03];
      const t = (z - LAUNCH.stern) / (LAUNCH.bow - LAUNCH.stern);
      return y < 0.005 + 0.05 * ss(0.5, 1, t) ? PAINTED : WOODY;
    } }));
    for (const s of [-1, 1]) {
      // The stripe along the water, a rail of wood along the edge of the deck.
      const edge = (y, u0 = 0.015, u1 = 0.965) => Array.from({ length: 22 }, (_, i) => {
        const t = u0 + (i / 21) * (u1 - u0);
        return [s * (LAUNCH.half(t) + 0.03), y(t), LAUNCH.stern + t * (LAUNCH.bow - LAUNCH.stern)];
      });
      const line = edge((t) => 0.012 + 0.05 * ss(0.5, 1, t));
      add('paint', laid(launchHull, 42, 2, (u, q) => {
        const a = line[Math.min(21, Math.floor(u * 21))];
        const b = line[Math.min(21, Math.floor(u * 21) + 1)];
        const k = u * 21 - Math.floor(u * 21);
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + (s > 0 ? 0.5 - q : q - 0.5) * 0.034, a[2] + (b[2] - a[2]) * k];
      }, { proud: 0.0025 }));
      add('deckwood', seam(launchHull, edge((t) => LAUNCH.sheer(t) - 0.016), 0.0155, { per: 3, proud: 0.002, sides: 8 }), null, 0.8);
      add('chrome', seam(launchHull, edge((t) => LAUNCH.sheer(t) - 0.018), 0.0052, { per: 3, proud: 0.0165, sides: 6 }));
      // Cleats, and lamps on the bow: green to starboard, red to port.
      for (const z of [0.72, -0.78]) {
        const X = LAUNCH.half((z - LAUNCH.stern) / 2.1) * 0.72;
        add('chrome', pipe([[s * X, 0.25 + 0.06 * ss(0, 1, z), z - 0.045], [s * X, 0.262 + 0.06 * ss(0, 1, z), z], [s * X, 0.25 + 0.06 * ss(0, 1, z), z + 0.045]], 0.0085));
        add('chrome', turned([[0.013, 0], [0.008, 0.03], [0.0001, 0.034]], 'y', 12), at3(s * X, 0.225 + 0.06 * ss(0, 1, z), z));
      }
      add(s > 0 ? 'red' : 'green', new THREE.SphereGeometry(0.017, 14, 10), at3(s * 0.045, 0.335, 0.9, 0, 0, 0, [0.7, 0.8, 1.3]));
    }
    add('chrome', slab(0.035, 0.012, 0.04, 0.008), at3(0, 0.33, 0.895));
    // The deck's planks, their seams filled in pale.
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.072;
      add('cream', laid(launchHull, 24, 1, (u, q) => [x * (1 - 0.15 * u) + (q - 0.5) * 0.0055, 0.6, 0.3 + u * (0.66 - abs(i) * 0.09)], { proud: 0.0012 }));
      add('cream', laid(launchHull, 12, 1, (u, q) => [x + (q - 0.5) * 0.0055, 0.6, -0.95 + u * 0.38], { proud: 0.0012 }));
    }
    // Round the cockpit, a coaming of wood; at the very bow, a strip of chrome.
    const rim = [];
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * PI * 2;
      const q = (abs(cos(a)) ** 6 + abs(sin(a)) ** 6) ** (-1 / 6);
      rim.push([cos(a) * q * 0.352, 0.6, -0.13 + sin(a) * q * 0.427]);
    }
    add('deckwood', seam(launchHull, [...rim, rim[0], rim[1]], 0.014, { per: 3, proud: 0.006, sides: 8 }), null, 0.7);
    add('chrome', seam(launchHull, [[0, 0.36, 1.13], [0, 0.26, 1.13], [0, 0.12, 1.08], [0, 0.0, 0.98]], 0.0085, { proud: 0.003 }));
    add('chrome', new THREE.TorusGeometry(0.02, 0.005, 8, 20), at3(0, 0.3, 1.125, 0, PI / 2));
    // The screen, the panel, the wheel.
    windscreen(add, 0, 0.375, 0.315, 0.29, 0.115, 0.42, 0.05, 0.0085);
    add('deckwood', slab(0.29, 0.042, 0.008, 0.007), at3(0, 0.215, 0.265, 0.25));
    for (const [x, r, t] of [[0, 0.028, 0.6], [0.09, 0.022, 1.7], [-0.09, 0.022, 2.3]]) dial(add, x, 0.218, 0.254, r, -0.25, t);
    wheelIn(add, 'boat', { rim: 'wood' });
    add('chrome', pipe([[0, 0.5, 0.065], [0, 0.26, 0.24]], 0.011));
    for (let i = 0; i < 7; i++) add('deckwood', slab(0.04, 0.005, 0.38), at3(-0.27 + i * 0.09, 0.108, -0.12), 1.1);
    add('deckwood', slab(0.26, 0.05, 0.22, 0.012), at3(0, 0.165, -0.2), 0.75);
    // The outboard: its cover in two colours, its leg, the plate over its screw.
    const cowl = (x, y, z) => smax(rbox(x, y, z - 0.06 * (y - 0.4), 0, 0.43, -1.13, 0.105, 0.135, 0.15, 0.07), y - 0.55 + 0.9 * x * x + 0.9 * (z + 1.13) ** 2, 0.03);
    add('white', shell(cowl, [-0.12, 0.28, -1.3], [0.12, 0.58, -0.96], 0.0155));
    for (const s of [-1, 1]) add('paint', laid(cowl, 18, 3, (u, q) => [s * 0.13, 0.415 + (s > 0 ? 0.5 - q : q - 0.5) * 0.055, -1.27 + u * 0.28], { proud: 0.002 }));
    add('black', shell((x, y, z) => rbox(x, y, z, 0, 0.275, -1.12, 0.09, 0.03, 0.135, 0.025), [-0.1, 0.24, -1.27], [0.1, 0.31, -0.97], 0.016));
    add('white', shell((x, y, z) => {
      let d = smax(rbox(x, y, z, 0, 0.0, -1.12, 0.036, 0.27, 0.075, 0.03), -0.25 - y, 0.01);
      d = smin(d, capsule(x, y, z, [0, -0.255, -1.17], [0, -0.255, -1.02], 0.036), 0.03);
      d = smin(d, rbox(x, y, z, 0, -0.15, -1.14, 0.075, 0.007, 0.12, 0.006), 0.02);
      return smin(d, rbox(x, y, z - 0.3 * (y + 0.3), 0, -0.33, -1.1, 0.008, 0.06, 0.05, 0.007), 0.02);
    }, [-0.08, -0.4, -1.28], [0.08, 0.27, -0.98], 0.0145));
    add('alloy', slab(0.075, 0.09, 0.02, 0.012), at3(0, 0.16, -1.0));
    add('black', pipe([[0.06, 0.3, -0.99], [0.12, 0.27, -0.9], [0.2, 0.235, -0.8]], 0.009));
    // A staff for its flag.
    add('chrome', pipe([[0.26, 0.21, -0.86], [0.27, 0.45, -0.88], [0.285, 0.72, -0.905]], 0.0065));
    add('chrome', new THREE.SphereGeometry(0.012, 12, 8), at3(0.286, 0.73, -0.906));
  });
  void [hull, rest];
  v.seat = mesh(cushion(0.25, 0.042, 0.22), v.pad, 0, 0.255, -0.2);
  const back = mesh(cushion(0.25, 0.036, 0.15), v.pad, 0, 0.44, -0.43);
  back.rotation.x = PI / 2 - 0.14;
  body.add(v.seat, back);
  v.prop = screw(body, 0, -0.255, -1.2, 0.1, madeOf);
  v.flag = flagOn(body, 0.285, 0.645, -0.905, 0.22, 0.14, [colour, '#f1ece0', colour]);
  return { ...v, height: 0.8, center: 0.25, pick: 0.8, shadow: 0, seen: 120 };
}

const FERRY = {
  stern: -1.78, bow: 1.86, camber: 0,
  half: (t) => 0.81 * (1 - max(0, (t - 0.55) / 0.45) ** 2.5) - 0.13 * max(0, (0.3 - t) / 0.3) ** 2,
  keel: (t) => -0.31 + 0.36 * ss(0.72, 1, t) ** 2,
  chine: (t) => -0.1 + 0.24 * ss(0.55, 1, t),
  sheer: (t) => 0.4 + 0.12 * ss(0.55, 1, t) ** 1.5 + 0.03 * ss(0.3, 0, t),
};
const ferryHull = hullOf(FERRY);
const ferryDeck = (x, y, z) => {
  const t = max(0, min(1, (z - FERRY.stern) / (FERRY.bow - FERRY.stern)));
  return max((abs(x) - FERRY.half(t) + 0.058 + 0.2 * ss(0.68, 1, t)) * 0.9, 0.3 - y, z - 1.62, -1.7 - z);
};
const ferrySkin = (x, y, z) => smax(ferryHull(x, y, z), -ferryDeck(x, y, z), 0.014);

function ferry(id) {
  const v = base();
  const { body } = v;
  const colour = STRIPES[(id + 1) % STRIPES.length];
  const madeOf = plain(v, lacquer(colour), { hull: lacquer('#e9e6dc'), deckwood: varnish('#a87443'), teak: stuff('#b58d5e', 'wood'), brass: stuff('#c9983f', 'gilt'), ring: stuff('#e2560f', 'rubber'), rope: stuff('#d9cba6', 'straw'), green: stuff('#0d8a4a', 'gem', { emissive: '#17e07a', emissiveIntensity: 0.4 }), buoy: stuff('#ece7da', 'rubber') });
  kit(body, 'ferry', madeOf, (add) => {
    add('hull', shell(ferrySkin, [-0.83, -0.33, -1.8], [0.83, 0.54, 1.88], 0.031, { tint: (x, y, z) => (ferryDeck(x, y, z) < 0.004 && y < 0.31 ? 0.35 : 1) }));
    const along = (s, y, u0 = 0.01, u1 = 0.97, n = 26) => Array.from({ length: n }, (_, i) => {
      const t = u0 + (i / (n - 1)) * (u1 - u0);
      return [s * (FERRY.half(t) + 0.03), y(t), FERRY.stern + t * (FERRY.bow - FERRY.stern)];
    });
    const strip = (s, y, wide, what) => {
      const line = along(s, y);
      add(what, laid(ferryHull, 64, 2, (u, q) => {
        const i = Math.min(24, Math.floor(u * 25));
        const k = u * 25 - i;
        return line[i].map((c, j) => c + (line[i + 1][j] - c) * k + (j === 1 ? (s > 0 ? 0.5 - q : q - 0.5) * wide : 0));
      }, { proud: 0.007 }));
    };
    for (const s of [-1, 1]) {
      strip(s, (t) => -0.02 + 0.06 * ss(0.6, 1, t), 0.09, 'paint');
      strip(s, (t) => 0.06 + 0.08 * ss(0.6, 1, t), 0.022, 'paint');
      // Its planks, lapped; a rubbing strake, and a capping rail.
      for (const h of [0.14, 0.22]) add('hull', seam(ferryHull, along(s, (t) => h + 0.1 * ss(0.55, 1, t)), 0.0075, { per: 2, proud: 0.001, sides: 6 }), null, 0.92);
      add('deckwood', seam(ferryHull, along(s, (t) => FERRY.sheer(t) - 0.07), 0.021, { per: 2, proud: 0.005, sides: 8 }), null, 0.75);
      add('deckwood', pipe(along(s, (t) => FERRY.sheer(t) + 0.012, 0.005, 0.965).map(([x, y, z]) => [x - s * 0.055, y, z]), 0.027, { per: 2, sides: 8 }), null, 0.85);
      // The rail over it, on its posts.
      const top = along(s, () => 0.655, 0.03, 0.9, 20).map(([x, y, z]) => [x - s * 0.06, y, z]);
      add('chrome', pipe(top, 0.0135, { per: 3, sides: 10 }));
      add('chrome', pipe(top.map(([x, y, z]) => [x, 0.535, z]), 0.006, { per: 3, sides: 6 }));
      for (let i = 0; i < 20; i += 3) add('chrome', pipe([[top[i][0], 0.4, top[i][2]], [top[i][0], 0.655, top[i][2]]], 0.0095));
      // A ring to throw to whoever falls in, with its line; two buoys hung over the side.
      add('ring', new THREE.TorusGeometry(0.125, 0.034, 14, 48), at3(s * 0.815, 0.575, -0.12, 0, PI / 2));
      for (let k = 0; k < 4; k++) add('white', new THREE.TorusGeometry(0.125, 0.0355, 12, 10, 0.5), at3(s * 0.815, 0.575, -0.12, 0, PI / 2).multiply(at3(0, 0, 0, 0, 0, (k * PI) / 2 + 0.53)));
      add('rope', new THREE.TorusGeometry(0.168, 0.0055, 6, 40), at3(s * 0.815, 0.575, -0.12, 0, PI / 2));
      for (const z of [0.62, -0.95]) {
        const X = s * (FERRY.half((z - FERRY.stern) / 3.64) + 0.075);
        add('buoy', turned([[0.0001, 0.14], [0.02, 0.135], [0.026, 0.115], [0.052, 0.085], [0.054, -0.085], [0.026, -0.115], [0.0001, -0.13]], 'y', 20), at3(X, 0.12, z));
        add('rope', pipe([[X, 0.255, z], [X - s * 0.02, 0.36, z], [X - s * 0.08, 0.45, z], [X - s * 0.1, 0.655, z]], 0.0055));
      }
      add(s > 0 ? 'red' : 'green', new THREE.SphereGeometry(0.026, 14, 10), at3(s * 0.462, 0.7, 1.292, 0, 0, 0, [0.8, 1, 1]));
      add('chrome', slab(0.02, 0.026, 0.012), at3(s * 0.44, 0.7, 1.288));
      // Cleats fore and aft.
      for (const z of [1.42, -1.6]) {
        add('chrome', pipe([[s * 0.3, 0.352, z - 0.06], [s * 0.3, 0.366, z], [s * 0.3, 0.352, z + 0.06]], 0.011));
        add('chrome', turned([[0.018, 0], [0.01, 0.04], [0.0001, 0.044]], 'y', 12), at3(s * 0.3, 0.32, z));
      }
    }
    // Planks for a deck.
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.115;
      const z1 = 1.62 - 1.05 * (abs(x) / 0.76) ** 2.4;
      const z0 = -1.66 + 0.2 * (abs(x) / 0.76) ** 3;
      add('teak', slab(0.0535, 0.008, (z1 - z0) / 2, 0.004), at3(x, 0.307, (z0 + z1) / 2), 0.86 + ((i * i * 7) % 5) * 0.05);
    }
    // The helm: a console, the wheel, a screen over it, a searchlight.
    add('deckwood', slab(0.42, 0.13, 0.04, 0.03), at3(0, 0.45, 1.26), 0.9);
    for (const [x, r, t] of [[0, 0.036, 0.6], [0.11, 0.026, 1.7], [-0.11, 0.026, 2.3]]) dial(add, x, 0.53, 1.215, r, 0, t);
    wheelIn(add, 'ferry', { rim: 'wood', spoke: 'brass' });
    add('brass', pipe([[0, 0.59, 1.055], [0, 0.5, 1.22]], 0.013));
    windscreen(add, 0, 0.735, 1.28, 0.43, 0.15, 0.2, 0.05, 0.0105);
    headlamp(add, 0, 0.62, 1.52, 0.062, { deep: 1.3 });
    add('chrome', pipe([[0, 0.31, 1.5], [0, 0.56, 1.5]], 0.012));
    // Benches: slats on iron legs.
    for (const z of [0.2, -0.45, -1.1]) {
      for (const x of [-0.3, 0.3]) {
        add('deckwood', slab(0.22, 0.009, 0.21, 0.006), at3(x, 0.342, z - 0.04), 0.8);
        for (const e of [-0.19, 0.19]) add('iron', pipe([[x + e, 0.31, z - 0.2], [x + e, 0.34, z - 0.2]], 0.01));
      }
    }
    add('deckwood', slab(0.23, 0.02, 0.22, 0.01), at3(0, 0.325, 0.8), 0.8);
    // The funnel, a band of its colour round it, black at the top.
    add('cream', turned([[0.16, 0.31], [0.155, 0.34], [0.135, 0.36], [0.128, 0.56]], 'y', 32), at3(0, 0, -1.48));
    add('paint', turned([[0.129, 0.555], [0.1295, 0.56], [0.126, 0.68], [0.125, 0.685]], 'y', 32), at3(0, 0, -1.48));
    add('black', turned([[0.09, 0.8], [0.12, 0.83], [0.132, 0.815], [0.125, 0.685], [0.1, 0.68]], 'y', 32), at3(0, 0, -1.48));
    for (const y of [0.558, 0.685]) add('brass', new THREE.TorusGeometry(0.1285, 0.005, 8, 40), at3(0, y, -1.48, PI / 2));
    add('brass', pipe([[0.1, 0.72, -1.36], [0.1, 0.86, -1.35], [0.1, 0.9, -1.3]], 0.008));
    add('brass', turned([[0.0001, -0.02], [0.012, -0.018], [0.014, 0.0], [0.034, 0.03], [0.03, 0.032]], 'z', 18), at3(0.1, 0.905, -1.285));
    add('deckwood', pipe([[0, 0.5, 1.72], [0, 1.18, 1.76]], 0.011));
    add('brass', new THREE.SphereGeometry(0.018, 12, 8), at3(0, 1.19, 1.76));
    // The rudder.
    add('hull', slab(0.013, 0.15, 0.09, 0.01), at3(0, -0.16, -1.86), 0.8);
  });
  v.seat = mesh(cushion(0.235, 0.04, 0.23), v.pad, 0, 0.342, 0.8);
  const back = mesh(cushion(0.235, 0.036, 0.18), v.pad, 0, 0.55, 0.555);
  back.rotation.x = PI / 2 - 0.1;
  body.add(v.seat, back);
  for (const z of [0.2, -0.45, -1.1]) for (const x of [-0.3, 0.3]) benchSeat(v, x, 0.38, z);
  v.prop = screw(body, 0, -0.24, -1.73, 0.12, madeOf, 4);
  v.flag = flagOn(body, 0, 1.09, 1.755, 0.27, 0.17, [colour, '#f1ece0', colour]);
  return { ...v, sea: true, height: 0.9, center: 0.3, pick: 1.25, shadow: 0, seen: 130 };
}

// ------------------------------------------------- the drilling machine

const YELLOW = '#d9960f';
const digHouse = (x, y, z) => {
  const ax = abs(x);
  let d = smax(smax(ax - 0.33, y - 0.72 + 0.1 * ss(0.1, 0.42, z), 0.04), smax(0.3 - y, smax(z - 0.4 + 0.35 * max(0, y - 0.5), -z - 0.64 + 0.6 * x * x, 0.05), 0.05), 0.05);
  return smin(d, rbox(x, y, z, 0, 0.42, -0.6, 0.34, 0.13, 0.09, 0.07), 0.03);
};
// Round a track: from a point `s` along its belt, where that is and which way
// is out of it.
const BELT = { r: 0.155, z0: -0.46, z1: 0.4, y: 0.17 };
const beltLong = 2 * (BELT.z1 - BELT.z0) + 2 * PI * BELT.r;
function onBelt(s) {
  const { r, z0, z1, y } = BELT;
  const long = z1 - z0;
  let q = ((s % beltLong) + beltLong) % beltLong;
  if (q < long) return [y + r, z0 + q, 0];
  q -= long;
  if (q < PI * r) return [y + cos(q / r) * r, z1 + sin(q / r) * r, q / r];
  q -= PI * r;
  if (q < long) return [y - r, z1 - q, PI];
  q -= long;
  return [y - cos(q / r) * r, z0 - sin(q / r) * r, PI + q / r];
}

function digger() {
  const v = base({ seat: '#2b2b2e' });
  const { body } = v;
  const beacon = lampGlass('#d9720f', '#ff8a1c', 4);
  v.owned.push(beacon);
  const madeOf = plain(v, lacquer(YELLOW), { drill: alloy('#9a9fa5', 0.46), beacon, tooth: alloy('#d8c48a', 0.35) });
  // Its tracks: a belt of rubber round two wheels and rollers, with bars on it
  // that go round as it goes.
  v.wheels = [];
  const lugs = [];
  const N = 32;
  for (const s of [-1, 1]) {
    for (const [z, r, y] of [[BELT.z0, 0.128, BELT.y], [BELT.z1, 0.128, BELT.y], [-0.25, 0.055, 0.085], [-0.03, 0.055, 0.085], [0.19, 0.055, 0.085]]) {
      const w = new THREE.Group();
      w.position.set(s * 0.42, y, z);
      w.userData.r = r;
      kit(w, `track-wheel|${r}`, madeOf, (add) => {
        add('iron', turned([[0.0001, 0.075], [r * 0.3, 0.075], [r * 0.34, 0.05], [r * 0.8, 0.045], [r * 0.84, 0.07], [r, 0.07], [r, -0.07], [r * 0.84, -0.07], [r * 0.8, -0.045], [r * 0.34, -0.05], [r * 0.3, -0.075], [0.0001, -0.075]], 'x', 30));
        if (r > 0.1) {
          for (let i = 0; i < 6; i++) {
            for (const e of [-1, 1]) add('black', new THREE.SphereGeometry(1, 10, 8), at3(e * 0.046, cos((i * PI) / 3) * r * 0.57, sin((i * PI) / 3) * r * 0.57, 0, 0, 0, [0.004, 0.017, 0.017]), 0.6);
            for (const e of [-1, 1]) add('alloy', new THREE.SphereGeometry(1, 8, 6), at3(e * 0.076, cos((i * PI) / 3 + 0.5) * r * 0.2, sin((i * PI) / 3 + 0.5) * r * 0.2, 0, 0, 0, 0.0065));
          }
        }
      });
      body.add(w);
      v.wheels.push(w);
    }
    const bars = new THREE.InstancedMesh(slab(0.092, 0.013, 0.017, 0.006), rubber(), N);
    bars.position.x = s * 0.42;
    bars.receiveShadow = true;
    bars.frustumCulled = false;
    body.add(bars);
    lugs.push(bars);
  }
  const m4 = new THREE.Matrix4();
  const roll = (far) => {
    for (const bars of lugs) {
      for (let i = 0; i < N; i++) {
        const [y, z, a] = onBelt(far + (i / N) * beltLong);
        bars.setMatrixAt(i, m4.makeRotationX(a).setPosition(0, y + cos(a) * 0.026, z + sin(a) * 0.026));
      }
      bars.instanceMatrix.needsUpdate = true;
    }
  };
  roll(0);
  kit(body, 'digger', madeOf, (add) => {
    const two = both(add);
    const loop = Array.from({ length: 72 }, (_, i) => {
      const [y, z, a] = onBelt((i / 72) * beltLong);
      return { p: [0, y, z], n: [0, cos(a), sin(a)] };
    });
    for (const s of [-1, 1]) {
      add('rubber', band(loop, [[-0.095, 0], [-0.095, 0.016], [0.095, 0.016], [0.095, 0], [0.09, -0.004], [-0.09, -0.004]], { closed: true, across: [1, 0, 0] }), at3(s * 0.42, 0, 0));
      add('iron', slab(0.05, 0.045, 0.36, 0.02), at3(s * 0.42, 0.17, -0.03), 0.9);
      // (A guard over it, where one steps up.)
      add('paint', slab(0.1, 0.009, 0.4, 0.007), at3(s * 0.425, 0.368, -0.1));
      for (let i = 0; i < 9; i++) add('black', slab(0.085, 0.003, 0.008, 0.002), at3(s * 0.425, 0.378, -0.42 + i * 0.08));
    }
    add('iron', slab(0.35, 0.06, 0.3, 0.02), at3(0, 0.24, -0.05), 0.8);
    add('paint', shell(digHouse, [-0.36, 0.28, -0.7], [0.36, 0.74, 0.42], 0.022));
    // Vents, bolts, and stripes of warning over its back.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) add('black', laid(digHouse, 6, 1, (u, q) => [s * 0.4, 0.46 + i * 0.026 + q * 0.012, -0.42 + (s > 0 ? 1 - u : u) * 0.24], { proud: 0.002 }));
      add('black', seam(digHouse, [[s * 0.4, 0.66, -0.06], [s * 0.4, 0.44, -0.06], [s * 0.4, 0.42, -0.04], [s * 0.4, 0.42, 0.18], [s * 0.4, 0.44, 0.2], [s * 0.4, 0.66, 0.2]], 0.0034, { proud: 0.0008, per: 6 }));
      add('chrome', slab(0.006, 0.022, 0.009), at3(s * 0.335, 0.55, 0.15));
    }
    for (let i = 0; i < 9; i++) add('black', laid(digHouse, 4, 8, (u, q) => [-0.3 + i * 0.072 + u * 0.034 + (1 - q) * 0.07, 0.34 + (1 - q) * 0.13, -0.85], { proud: 0.0025 }));
    // The arm in front, a ram either side of it, its pipes, and the gearbox.
    add('paint', shell((x, y, z) => smin(rbox(x, y, z, 0, 0.5, 0.46, 0.085, 0.075, 0.16, 0.03), drumZ(x, y, z, 0, 0.53, 0.6, 0.15, 0.075, 0.02), 0.03), [-0.16, 0.37, 0.28], [0.16, 0.69, 0.69], 0.018));
    for (const s of [-1, 1]) {
      add('black', pipe([[s * 0.2, 0.4, 0.36], [s * 0.16, 0.44, 0.5]], 0.022, { sides: 12 }));
      add('chrome', pipe([[s * 0.16, 0.44, 0.5], [s * 0.13, 0.47, 0.61]], 0.0115, { sides: 10 }));
      add('black', pipe([[s * 0.05, 0.6, 0.36], [s * 0.07, 0.7, 0.45], [s * 0.08, 0.7, 0.53], [s * 0.07, 0.655, 0.58]], 0.0105));
      headlamp(add, s * 0.24, 0.6, 0.4, 0.045, { ring: 'black' });
    }
    for (let i = 0; i < 10; i++) add('alloy', new THREE.SphereGeometry(1, 8, 6), at3(cos((i / 10) * PI * 2) * 0.125, 0.53 + sin((i / 10) * PI * 2) * 0.125, 0.676, 0, 0, 0, [0.011, 0.011, 0.007]));
    // Where one sits: a box on springs, a lever to each hand, a bar behind.
    add('black', shell((x, y, z) => smin(rbox(x, y, z, 0, 0.785, -0.235, 0.215, 0.06, 0.24, 0.035), rbox(x, y, z, 0, 1.03, -0.5, 0.205, 0.2, 0.04, 0.035), 0.05), [-0.23, 0.72, -0.56], [0.23, 1.24, 0.02], 0.021));
    for (const s of [-1, 1]) {
      add('black', slab(0.055, 0.045, 0.13, 0.02), at3(s * 0.21, 0.81, 0.1));
      add('chrome', pipe([[s * 0.2, 0.84, 0.13], [s * 0.195, 0.98, 0.115], [s * 0.19, 1.075, 0.1]], 0.0085));
      add('black', turned([[0.0001, 0.06], [0.015, 0.055], [0.019, 0.04], [0.0165, 0.0], [0.019, -0.045], [0.012, -0.055]], 'y', 18), at3(s * 0.19, 1.115, 0.1));
      two('red', new THREE.SphereGeometry(0.009, 10, 8), 0.2, 0.863, 0.18);
    }
    add('black', pipe([[-0.3, 0.72, -0.56], [-0.3, 1.38, -0.58], [-0.24, 1.5, -0.585], [0.24, 1.5, -0.585], [0.3, 1.38, -0.58], [0.3, 0.72, -0.56]], 0.021, { sides: 12 }));
    add('black', pipe([[-0.3, 1.05, -0.57], [0.3, 1.05, -0.57]], 0.014));
    add('black', turned([[0.05, -0.012], [0.055, 0.0], [0.055, 0.014], [0.0001, 0.016]], 'y', 24), at3(0.24, 1.518, -0.585));
    add('beacon', turned([[0.044, 0.0], [0.045, 0.045], [0.034, 0.075], [0.0001, 0.086]], 'y', 24), at3(0.24, 1.532, -0.585));
    // Its exhaust, a flap on top.
    add('alloy', pipe([[-0.22, 0.7, -0.42], [-0.22, 0.92, -0.42]], 0.03, { sides: 14 }), null, 0.7);
    add('alloy', pipe([[-0.22, 0.9, -0.42], [-0.22, 1.08, -0.42], [-0.22, 1.15, -0.46]], 0.0165, { sides: 12 }), null, 0.8);
  });
  v.seat = mesh(cushion(0.195, 0.036, 0.205, { pleat: 0.095 }), v.pad, 0, 0.868, -0.225);
  const back = mesh(cushion(0.185, 0.034, 0.18, { pleat: 0.095 }), v.pad, 0, 1.05, -0.455);
  back.rotation.x = PI / 2 - 0.05;
  body.add(v.seat, back);
  // The drill: a screw drawn to a point, with teeth all along its edge.
  const drill = new THREE.Group();
  drill.position.set(0, 0.53, 0.68);
  kit(drill, 'drill', madeOf, (add) => {
    const L = 0.62;
    const wide = (t) => 0.315 * (1 - t) ** 0.82 + 0.012;
    add('drill', turned([[0.0001, 0.02], [0.17, 0.02], [0.175, 0.05], [0.13, 0.07], [0.095, 0.12], [0.07, 0.32], [0.03, 0.55], [0.0001, L]], 'z', 30));
    const turns = 3.6;
    const at = (t, q) => {
      const a = t * turns * PI * 2;
      const r = 0.05 * (1 - t) + (wide(t) - 0.05 * (1 - t)) * q;
      return [cos(a) * r, sin(a) * r, 0.05 + t * (L - 0.07) - 0.02 * q];
    };
    add('drill', sheet(150, 5, (u, q) => at(u, q), { th: 0.011, tint: (u, q) => 0.8 + 0.35 * q }));
    add('drill', sheet(150, 5, (u, q) => {
      const [x, y, z] = at(u, q);
      return [-x, -y, z];
    }, { th: 0.011, tint: (u, q) => 0.8 + 0.35 * q }));
    for (let i = 0; i < 30; i++) {
      const t = (i + 0.5) / 31;
      for (const s of [1, -1]) {
        const [x, y, z] = at(t, 1);
        add('tooth', new THREE.ConeGeometry(0.0135, 0.042, 5), at3(s * x, s * y, z + 0.008, PI / 2, 0, 0).multiply(at3(0, 0, 0, 0, t * 20, 0.5)));
      }
    }
    add('tooth', new THREE.ConeGeometry(0.018, 0.06, 6), at3(0, 0, L + 0.02, PI / 2));
  });
  body.add(drill);
  v.drill = drill;
  v.beacon = beacon;
  v.animate = () => roll(v.wheels[0].rotation.x * 0.17);
  return { ...v, height: 1.4, center: 0.6, pick: 0.85, shadow: 0.8, seen: 110 };
}

// ------------------------------------------------------------- mine cart

function minecart() {
  const v = base({ lamp: '#ffc46a' });
  const { body } = v;
  const madeOf = plain(v, lacquer('#3a3d42'), { plank: stuff('#8d6a48', 'wood'), strap: stuff('#4d4a48', 'iron') });
  const spoked = (add, { r, w, out }) => {
    add('strap', turned([[r * 0.8, out * w * 0.5], [r * 1.0, out * w * 0.5], [r * 1.0, -out * w * 0.2], [r * 1.16, -out * w * 0.26], [r * 1.16, -out * w * 0.5], [r * 0.8, -out * w * 0.5]], 'x', 36));
    add('strap', turned([[0.0001, out * w * 0.7], [r * 0.18, out * w * 0.7], [r * 0.24, out * w * 0.5], [r * 0.24, -out * w * 0.5], [0.0001, -out * w * 0.5]], 'x', 20));
    for (let i = 0; i < 6; i++) add('strap', slab(w * 0.17, r * 0.32, r * 0.085), at3(0, cos((i * PI) / 3) * r * 0.52, sin((i * PI) / 3) * r * 0.52, (i * PI) / 3));
  };
  v.wheels = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.33, 0.115, sz * 0.27);
    g.userData.r = 0.115;
    kit(g, `cart-wheel|${sx}`, madeOf, (add) => spoked(add, { r: 0.1, w: 0.055, out: sx }));
    body.add(g);
    return g;
  });
  kit(body, 'minecart', madeOf, (add) => {
    // The tub of planks, leaning out a little, a gap between each.
    const lean = 0.05;
    const wide = (y) => 0.315 + (y - 0.2) * lean * 1.6;
    const long = (y) => 0.405 + (y - 0.2) * lean * 1.6;
    for (let i = 0; i < 4; i++) {
      const y = 0.265 + i * 0.121;
      const t = 0.88 + ((i * 37) % 5) * 0.05;
      for (const s of [-1, 1]) {
        add('plank', slab(0.018, 0.0575, long(y), 0.006), at3(s * wide(y), y, 0, 0, 0, -s * lean * 1.5), t);
        add('plank', slab(wide(y), 0.0575, 0.018, 0.006), at3(0, y, s * long(y), s * lean * 1.5), t * 0.95);
      }
    }
    for (let i = 0; i < 5; i++) add('plank', slab(0.06, 0.016, 0.4, 0.005), at3(-0.25 + i * 0.125, 0.205, 0), 0.7 + ((i * 3) % 4) * 0.06);
    const rivet = (x, y, z, nx, nz) => add('strap', new THREE.SphereGeometry(1, 8, 6), at3(x + nx * 0.004, y, z + nz * 0.004, 0, 0, 0, [nx ? 0.006 : 0.0095, 0.0095, nz ? 0.006 : 0.0095]), 1.25);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // Iron round each corner, riveted on.
        const [x0, z0, x1, z1] = [sx * (wide(0.2) + 0.022), sz * (long(0.2) + 0.022), sx * (wide(0.7) + 0.022), sz * (long(0.7) + 0.022)];
        const corner = (u, q) => [x0 + (x1 - x0) * q, 0.2 + 0.51 * q, z0 + (z1 - z0) * q];
        add('strap', sheet(1, 1, (u, q) => {
          const p = corner(u, q);
          return [p[0], p[1], p[2] - sz * (sx * sz > 0 ? u : 1 - u) * 0.07];
        }, { th: 0.007 }));
        add('strap', sheet(1, 1, (u, q) => {
          const p = corner(u, q);
          return [p[0] - sx * (sx * sz > 0 ? 1 - u : u) * 0.07, p[1], p[2]];
        }, { th: 0.007 }));
        for (let k = 0; k < 4; k++) {
          const p = corner(0, 0.09 + k * 0.25);
          rivet(p[0], p[1], p[2] - sz * 0.045, sx, 0);
          rivet(p[0] - sx * 0.045, p[1], p[2], 0, sz);
        }
      }
      // A strap down the middle of each side, and down each end.
      const y = 0.45;
      add('strap', slab(0.004, 0.255, 0.024, 0.003), at3(sx * (wide(y) + 0.022), y, 0, 0, 0, -sx * lean * 1.5));
      add('strap', slab(0.024, 0.255, 0.004, 0.003), at3(0, y, sx * (long(y) + 0.022), sx * lean * 1.5));
      for (let k = 0; k < 4; k++) {
        const h = 0.26 + k * 0.125;
        rivet(sx * (wide(h) + 0.026), h, 0, sx, 0);
        rivet(0, h, sx * (long(h) + 0.026), 0, sx);
      }
      // Under it: a beam each side, boxes for its axles, a hook at each end.
      add('plank', slab(0.032, 0.036, 0.5, 0.008), at3(sx * 0.22, 0.155, 0), 0.6);
      for (const z of [-0.27, 0.27]) add('strap', slab(0.022, 0.045, 0.05, 0.01), at3(sx * 0.265, 0.13, z));
      add('strap', pipe([[0, 0.155, sx * 0.43], [0, 0.155, sx * 0.54], [0, 0.175, sx * 0.565], [0, 0.2, sx * 0.55]], 0.0125));
    }
    add('strap', pipe([[-0.25, 0.155, 0.49], [0.25, 0.155, 0.49]], 0.02));
    add('strap', pipe([[-0.25, 0.155, -0.49], [0.25, 0.155, -0.49]], 0.02));
    for (const z of [-0.27, 0.27]) add('strap', pipe([[-0.33, 0.115, z], [0.33, 0.115, z]], 0.017));
    // A rolled rim of iron round the top.
    const W = wide(0.7) + 0.006;
    const L = long(0.7) + 0.006;
    add('strap', hoopOf(W, L, 0.03, 0.0165), at3(0, 0.712, 0, PI / 2));
    add('plank', slab(0.27, 0.016, 0.17, 0.006), at3(0, 0.262, -0.02), 0.9);
    for (const s of [-1, 1]) add('plank', slab(0.02, 0.03, 0.15, 0.006), at3(s * 0.2, 0.235, -0.02), 0.6);
    // A miner's lamp hung on the front, its flame behind glass.
    const [lx, ly, lz] = [0.19, 0.82, L + 0.04];
    add('strap', pipe([[lx, 0.66, L + 0.012], [lx, 0.9, L + 0.012], [lx, 0.985, L + 0.022], [lx, 0.985, lz]], 0.0075));
    add('brass', turned([[0.0001, -0.075], [0.046, -0.075], [0.05, -0.066], [0.05, -0.038], [0.04, -0.034]], 'y', 24), at3(lx, ly, lz));
    add('brass', turned([[0.04, 0.052], [0.048, 0.056], [0.046, 0.068], [0.026, 0.09], [0.024, 0.11], [0.0001, 0.114]], 'y', 24), at3(lx, ly, lz));
    add('glass', turned([[0.036, -0.036], [0.041, -0.01], [0.041, 0.03], [0.036, 0.053]], 'y', 24), at3(lx, ly, lz));
    add('lens', turned([[0.0001, -0.03], [0.012, -0.018], [0.013, -0.004], [0.006, 0.018], [0.0001, 0.034]], 'y', 14), at3(lx, ly, lz));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + 0.4;
      add('brass', pipe([[lx + cos(a) * 0.046, ly - 0.04, lz + sin(a) * 0.046], [lx + cos(a) * 0.046, ly + 0.058, lz + sin(a) * 0.046]], 0.0028, { sides: 5 }));
    }
    add('brass', new THREE.TorusGeometry(0.022, 0.0035, 6, 20), at3(lx, ly + 0.135, lz, 0, PI / 2));
  });
  v.seat = mesh(cushion(0.25, 0.024, 0.165, { pleat: 0 }), v.pad, 0, 0.302, -0.02);
  body.add(v.seat);
  return { ...v, height: 1, center: 0.45, pick: 0.6, shadow: 0.55, seen: 100 };
}

// ------------------------------------------------------ scooter and sled

const SCOOTERS = ['#a8160f', '#17408c', '#1c6a3a', '#54307c', '#c4540f', '#b0567c'];

function scooter(id) {
  const v = base({ seat: '#2a2a2d' });
  const { body } = v;
  v.pad.dispose();
  v.pad = ownOf(stuff('#ffffff', 'foam'));
  v.pad.color.set(v.padColor);
  const madeOf = plain(v, lacquer(SCOOTERS[id % SCOOTERS.length], 0.3), { grip: stuff('#1f1f22', 'foam') });
  const spokes = (add, { w, bore, out }) => {
    const X = (list) => turned(list.map(([r, x]) => [r, out * x]), 'x', 32);
    add('paint', X([[bore * 0.86, -w * 0.45], [bore * 1.02, -w * 0.45], [bore * 1.02, w * 0.45], [bore * 0.86, w * 0.45], [bore * 0.8, 0]]));
    for (let i = 0; i < 6; i++) add('paint', slab(w * 0.24, bore * 0.42, bore * 0.1), at3(0, cos((i * PI) / 3) * bore * 0.48, sin((i * PI) / 3) * bore * 0.48, (i * PI) / 3));
    add('alloy', X([[0.0001, w * 0.62], [bore * 0.22, w * 0.62], [bore * 0.27, w * 0.4], [bore * 0.27, -w * 0.4], [bore * 0.22, -w * 0.62], [0.0001, -w * 0.62]]));
  };
  v.wheels = [0.43, -0.42].map((z) => wheelOn(body, 0, 0.11, z, 0.11, 0.045, { key: 'scooter', tread: 'slick', bore: 0.078, madeOf, face: spokes }));
  const [gx, gy, gz] = [0.29, 0.96, 0.29];
  kit(body, 'scooter', madeOf, (add) => {
    // The deck, curved up in front to where the column goes through.
    add('paint', shell((x, y, z) => {
      const ax = abs(x);
      const w = 0.062 * ss(-0.36, -0.24, z) + 0.02 + 0.055 * (1 - ss(0.16, 0.36, z));
      const mid = 0.148 + 0.075 * ss(0.2, 0.38, z);
      return smax(smax(ax - w, abs(y - mid) - 0.017, 0.012), max(z - 0.36, -0.4 - z), 0.02);
    }, [-0.14, 0.12, -0.4], [0.14, 0.25, 0.36], 0.0125));
    for (const s of [-1, 1]) add('alloy', slab(0.007, 0.014, 0.055, 0.004), at3(s * 0.033, 0.125, -0.41));
    add('alloy', turned([[0.0001, 0.05], [0.012, 0.05], [0.012, -0.05], [0.0001, -0.05]], 'x', 14), at3(0, 0.11, -0.42));
    // A guard over the back wheel, pressed down with a heel to brake.
    add('alloy', sheet(14, 4, (u, q) => {
      const a = 0.35 + u * 1.65;
      return [(0.5 - q) * 0.058, 0.11 + sin(a) * 0.128, -0.42 + cos(a) * 0.128];
    }, { th: 0.006 }));
    // The fork, the column, its collar and the bar.
    const up = (t) => [0, 0.11 + (0.9 - 0.11) * t, 0.43 - 0.135 * t];
    for (const s of [-1, 1]) add('alloy', pipe([[s * 0.034, 0.11, 0.43], [s * 0.034, 0.21, 0.413], [s * 0.022, 0.252, 0.405]], 0.0095, { sides: 10 }));
    add('alloy', turned([[0.0001, 0.05], [0.011, 0.05], [0.011, -0.05], [0.0001, -0.05]], 'x', 14), at3(0, 0.11, 0.43));
    add('paint', pipe([up(0.17), up(0.29)], 0.028, { sides: 16 }));
    add('alloy', pipe([up(0.16), up(0.62)], 0.0205, { sides: 16 }));
    add('chrome', pipe([up(0.6), [0, gy, gz]], 0.0155, { sides: 16 }));
    add('black', pipe([up(0.585), up(0.64)], 0.0265, { sides: 16 }));
    add('chrome', pipe([[0.024, 0.603, 0.342], [0.05, 0.6, 0.336], [0.058, 0.565, 0.34]], 0.0055));
    add('chrome', pipe([[-gx - 0.055, gy, gz], [-0.12, gy, gz], [0, gy, gz], [0.12, gy, gz], [gx + 0.055, gy, gz]], 0.0135, { sides: 14 }));
    for (const s of [-1, 1]) add('grip', turned(Array.from({ length: 25 }, (_, i) => [i === 0 || i === 24 ? 0.02 : 0.0225 - 0.0022 * (i % 2), -0.062 + (i / 24) * 0.124]), 'x', 20), at3(s * gx, gy, gz));
    for (const s of [-1, 1]) add('black', new THREE.SphereGeometry(0.021, 12, 8), at3(s * (gx + 0.062), gy, gz, 0, 0, 0, [0.5, 1, 1]));
    // A bell for a thumb, and a lamp.
    add('chrome', turned([[0.0001, 0.022], [0.016, 0.019], [0.026, 0.008], [0.028, 0.0], [0.0001, -0.002]], 'y', 24), at3(-0.17, gy + 0.024, gz + 0.004, 0.2));
    add('black', slab(0.008, 0.012, 0.012), at3(-0.17, gy + 0.012, gz));
    add('chrome', pipe([[-0.145, gy + 0.018, gz - 0.012], [-0.13, gy + 0.03, gz - 0.026]], 0.0035));
    headlamp(add, 0, 0.885, 0.325, 0.025, { ring: 'black' });
    headlamp(add, 0, 0, 0, 0.0135, { ring: 'black', lens: 'red', m: at3(0, 0.215, -0.515, 0, PI) });
    // A leg to stand it up on.
    add('alloy', pipe([[-0.055, 0.128, -0.1], [-0.075, 0.09, -0.16], [-0.082, 0.075, -0.27]], 0.0065));
  });
  // The grip on top of it, the rider's colour.
  v.seat = mesh(slab(0.066, 0.004, 0.24, 0.003), v.pad, 0, 0.168, -0.08);
  body.add(v.seat);
  return { ...v, height: 1.05, center: 0.55, pick: 0.65, shadow: 0.5, seen: 95 };
}

function sled(id) {
  const v = base({ seat: '#7d2a22' });
  const { body } = v;
  v.pad.dispose();
  v.pad = ownOf(stuff('#ffffff', 'wool'));
  v.pad.color.set(v.padColor);
  const tone = ['#c08a4f', '#a8713c', '#cc9b62'][id % 3];
  const madeOf = plain(v, varnish(tone), { ash: varnish(tone), rope: stuff('#cdb98c', 'straw') });
  kit(body, 'sled', madeOf, (add) => {
    // Runners of ash, steamed and bent up in front, shod with steel.
    const run = [[0.045, -0.52], [0.042, -0.3], [0.042, 0.0], [0.042, 0.22], [0.062, 0.36], [0.12, 0.475], [0.21, 0.545], [0.31, 0.55], [0.385, 0.5], [0.405, 0.43]];
    const curve = new THREE.CatmullRomCurve3(run.map(([y, z]) => new THREE.Vector3(0, y, z)));
    const line = Array.from({ length: 49 }, (_, i) => {
      const p = curve.getPoint(i / 48);
      const t = curve.getTangent(i / 48);
      return { p: p.toArray(), n: [0, t.z, -t.y] };
    });
    const oblong = (w, h, y = 0) => [[-w, -h + y], [-w * 0.8, -h * 1.12 + y], [w * 0.8, -h * 1.12 + y], [w, -h + y], [w, h + y], [w * 0.8, h * 1.12 + y], [-w * 0.8, h * 1.12 + y], [-w, h + y]];
    for (const s of [-1, 1]) {
      const at = at3(s * 0.33, 0, 0, 0, 0, 0);
      add('ash', band(line, oblong(0.0165, 0.0155), { across: [1, 0, 0] }), at);
      add('chrome', band(line.slice(0, 40), oblong(0.0125, 0.0035, -0.0205), { across: [1, 0, 0] }), at);
      // Posts up from it, leaning in, and a rail along their tops.
      for (const z of [-0.4, -0.08, 0.22]) {
        add('ash', slab(0.014, 0.088, 0.021, 0.006), at3(s * 0.322, 0.145, z, 0, 0, s * 0.08), 0.92);
        add('alloy', pipe([[s * 0.35, 0.1, z], [s * 0.3, 0.1, z]], 0.0055));
      }
      add('ash', slab(0.0145, 0.0145, 0.42, 0.005), at3(s * 0.315, 0.237, -0.1), 0.95);
    }
    for (const z of [-0.4, -0.08, 0.22]) add('ash', slab(0.325, 0.0165, 0.0225, 0.007), at3(0, 0.225, z), 0.88);
    // The bar across its curls, to hold on to; a rope lying on the slats.
    add('ash', turned([[0.0001, 0.36], [0.013, 0.357], [0.0165, 0.34], [0.0165, -0.34], [0.013, -0.357], [0.0001, -0.36]], 'x', 16), at3(0, 0.4, 0.43));
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.098;
      const z1 = 0.33 - 0.004 * (i - 3) ** 2;
      add('ash', shell((X, y, z) => rbox(X, y, z, 0, 0, 0, 0.04, 0.0095, 0.42, 0.0085), [-0.04, -0.01, -0.42], [0.04, 0.01, 0.42], 0.012), at3(x, 0.262, z1 - 0.42), 0.88 + ((i * 5) % 4) * 0.06);
      for (const z of [-0.4, -0.08, 0.22]) add('alloy', new THREE.SphereGeometry(1, 8, 6), at3(x, 0.2715, z, 0, 0, 0, [0.0065, 0.0025, 0.0065]));
    }
    add('rope', pipe([[-0.33, 0.385, 0.45], [-0.3, 0.33, 0.44], [-0.22, 0.29, 0.34], [-0.1, 0.284, 0.24], [0.04, 0.284, 0.2], [0.16, 0.284, 0.25], [0.25, 0.3, 0.36], [0.3, 0.34, 0.44], [0.33, 0.385, 0.45]], 0.0095, { per: 8 }));
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add('rope', new THREE.TorusGeometry(0.024, 0.009, 8, 20), at3(s * (0.318 + k * 0.014), 0.4, 0.43, 0, PI / 2));
  });
  v.seat = mesh(cushion(0.29, 0.0155, 0.2, { pleat: 0, puff: 0.006 }), v.pad, 0, 0.285, -0.06);
  body.add(v.seat);
  return { ...v, height: 0.45, center: 0.2, pick: 0.35, shadow: 0.55, seen: 90 };
}

// ------------------------------------------------ a hoop, a jump rope

function hoop(id) {
  const v = base();
  const turn = new THREE.Group();
  turn.position.y = 0.02;
  v.body.add(turn);
  const tapes = [['#c1121f', '#f1ece2'], ['#17408c', '#e8b81c'], ['#54307c', '#e7a7c4'], ['#0f7a6d', '#f1ece2']];
  const [a, b] = tapes[id % tapes.length].map(lin);
  kit(turn, `hoop|${id % tapes.length}`, { tube: stuff('#ffffff', 'pearl') }, (add) => {
    // A plastic pipe with tape wound round and round it, joined in one place.
    add('tube', sheet(260, 12, (u, q) => {
      const t = u * PI * 2;
      const w = q * PI * 2;
      const r = 0.0165 + (abs(u - 0.5) < 0.012 ? 0.0025 : 0);
      return [cos(t) * (0.42 + cos(w) * r), sin(w) * r, sin(t) * (0.42 + cos(w) * r)];
    }, { round: true, tint: (u, q) => (abs(u - 0.5) < 0.012 ? [0.03, 0.03, 0.03] : (u * 26 + q) % 1 < 0.45 ? a : b) }));
  });
  return { ...v, hoopRing: turn, height: 0.12, center: 0.06, pick: 0.45, shadow: 0.45, seen: 80 };
}

function rope() {
  const v = base();
  kit(v.body, 'jump-rope', { cord: stuff('#ffffff', 'cloth'), wood: varnish('#a8342a'), alloy: alloy() }, (add) => {
    // Coiled up on the ground, its handles on top.
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const a = t * PI * 2 * 3.3;
      const r = 0.25 + 0.035 * sin(a * 0.31 + 1) + 0.02 * sin(a * 0.83);
      pts.push([cos(a) * r + 0.03 * sin(t * 5), 0.011 + t * 0.042 + 0.004 * sin(a * 1.7), sin(a) * r]);
    }
    const ends = [[pts[0], pts[1], 1], [pts.at(-1), pts.at(-2), -1]].map(([p, q]) => {
      const d = [p[0] - q[0], p[2] - q[2]];
      const l = Math.hypot(...d);
      return { p, d: [d[0] / l, d[1] / l] };
    });
    const line = pts.map((p) => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(line);
    add('cord', sheet(420, 7, (u, q) => {
      const p = curve.getPoint(u);
      const t = curve.getTangent(u);
      const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const w = q * PI * 2;
      return [p.x + side.x * cos(w) * 0.0085, p.y + sin(w) * 0.0085, p.z + side.z * cos(w) * 0.0085];
    }, { tint: (u, q) => ((u * 170 + q * 2) % 1 < 0.3 ? lin('#a8342a') : lin('#e6dcc4')) }));
    for (const { p, d } of ends) {
      const a = Math.atan2(d[0], d[1]);
      const m = at3(p[0] + d[0] * 0.08, max(0.018, p[1] + 0.004), p[2] + d[1] * 0.08, 0, a, 0);
      add('wood', turned([[0.006, -0.085], [0.0125, -0.082], [0.0135, -0.06], [0.011, -0.04], [0.0135, 0.0], [0.0145, 0.045], [0.012, 0.075], [0.006, 0.083], [0.0001, 0.084]], 'z', 18), m);
      add('alloy', turned([[0.0075, -0.09], [0.0105, -0.088], [0.0105, -0.08], [0.0075, -0.079]], 'z', 14), m);
    }
  });
  return { ...v, height: 0.16, center: 0.08, pick: 0.45, shadow: 0.42, seen: 80 };
}

// ------------------------------------------------------------ helicopter

const COPTERS = ['#a8160f', '#17408c', '#d79c12', '#0f7a6d', '#b0567c', '#54307c'];
const copterRoom = (x, y, z) => smax(rbox(x, y, z, 0, 0.7, -0.02, 0.43, 0.41, 0.74, 0.12), 0.29 - y, 0.03);
function copterSkin(x, y, z) {
  const ax = abs(x);
  // An egg of a cabin, cut off level, its doorways cut down lower.
  const front = z > 0 ? (z / 0.98) ** 2 : (z / 1.12) ** 2;
  let d = (sqrt((x / 0.53) ** 2 + ((y - 0.6) / 0.42) ** 2 + front) - 1) * 0.42;
  d = smax(d, y - 0.66 + 0.2 * ss(0.32, 0.12, abs(z + 0.02 - 0.18)) * ss(0.2, 0.36, ax) - 0.1 * ss(-0.5, -0.75, z), 0.025);
  d = smax(d, -0.86 - z, 0.05);
  return smax(d, -copterRoom(x, y, z), 0.016);
}

function helicopter(id) {
  const v = base({ seat: '#38383d' });
  const { body } = v;
  const colour = COPTERS[id % COPTERS.length];
  const blur = new THREE.MeshBasicMaterial({ color: '#2c2f33', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  v.owned.push(blur);
  const madeOf = plain(v, lacquer(colour, 0.15), { blade: lacquer('#3d4146'), tip: lacquer('#d99a14'), yellow: stuff('#d99a14', 'paint'), beacon: red() });
  kit(body, 'helicopter', madeOf, (add) => {
    add('paint', shell(copterSkin, [-0.54, 0.17, -0.9], [0.54, 0.8, 0.99], 0.0265, { tint: (x, y, z) => (copterRoom(x, y, z) < 0.004 && y < 0.62 ? [0.12, 0.115, 0.11] : 1) }));
    for (const s of [-1, 1]) {
      // A stripe of white along it.
      add('white', laid(copterSkin, 40, 2, (u, q) => [s * 0.6, 0.425 + (s > 0 ? 0.5 - q : q - 0.5) * 0.05 + 0.05 * u, -0.8 + u * 1.5], { proud: 0.005 }));
      // The skids, turned up in front, on two bowed legs; a step.
      add('alloy', pipe([[s * 0.55, 0.05, -0.75], [s * 0.55, 0.035, -0.6], [s * 0.55, 0.035, 0.5], [s * 0.55, 0.05, 0.72], [s * 0.55, 0.12, 0.88]], 0.024, { sides: 12 }));
      add('black', pipe([[s * 0.55, 0.0165, -0.55], [s * 0.55, 0.0165, 0.5]], 0.015));
      add('alloy', slab(0.05, 0.007, 0.09), at3(s * 0.555, 0.135, 0.42));
      add('alloy', pipe([[s * 0.545, 0.05, 0.42], [s * 0.545, 0.14, 0.42]], 0.01));
    }
    for (const z of [-0.45, 0.42]) add('alloy', pipe([[-0.55, 0.035, z], [-0.5, 0.14, z], [-0.34, 0.215, z], [0, 0.235, z], [0.34, 0.215, z], [0.5, 0.14, z], [0.55, 0.035, z]], 0.0185, { sides: 12 }));
    // The bubble of glass in front, in its frame; a post of dials in it.
    const bubble = (u, q) => {
      const a = (u - 0.5) * PI * 0.99;
      const h = q * PI * 0.47;
      return [sin(a) * cos(h) ** 0.75 * 0.49, 0.645 + sin(h) * 0.62, 0.3 + cos(a) * cos(h) ** 0.75 * 0.66];
    };
    add('glass', sheet(36, 16, (u, q) => bubble(u, q), { th: 0.005 }));
    const edge = [...Array.from({ length: 13 }, (_, i) => bubble(0, i / 12)), ...Array.from({ length: 13 }, (_, i) => bubble(1, 1 - i / 12))];
    add('alloy', pipe(edge, 0.0105, { per: 3 }));
    add('black', pipe(Array.from({ length: 25 }, (_, i) => bubble(i / 24, 0)), 0.0095, { per: 3 }));
    add('alloy', pipe(Array.from({ length: 13 }, (_, i) => bubble(0.5, i / 12)), 0.0065, { per: 3 }));
    add('black', shell((x, y, z) => smin(rbox(x, y, z, 0, 0.44, 0.76, 0.05, 0.18, 0.05, 0.03), rbox(x, y, z + 0.2 * (y - 0.66), 0, 0.66, 0.76, 0.17, 0.085, 0.035, 0.025), 0.04), [-0.18, 0.28, 0.68], [0.18, 0.76, 0.84], 0.017));
    for (const [x, y, r, t] of [[-0.1, 0.695, 0.03, 0.6], [0, 0.695, 0.03, 1.5], [0.1, 0.695, 0.03, 2.2], [-0.05, 0.625, 0.026, 0.9], [0.05, 0.625, 0.026, 1.9]]) dial(add, x, y, 0.72 - (y - 0.66) * 0.2, r, 0.2, t);
    // The stick, with a grip for each hand, and pedals.
    add('chrome', pipe([[0, 0.3, 0.6], [0, 0.5, 0.58], [0, 0.63, 0.56]], 0.011));
    add('black', pipe([[-0.08, 0.76, 0.56], [-0.08, 0.68, 0.56], [-0.05, 0.64, 0.56], [0.05, 0.64, 0.56], [0.08, 0.68, 0.56], [0.08, 0.76, 0.56]], 0.0125, { sides: 10 }));
    add('red', new THREE.SphereGeometry(0.007, 8, 6), at3(0.08, 0.772, 0.555));
    for (const s of [-1, 1]) add('alloy', slab(0.03, 0.045, 0.006), at3(s * 0.1, 0.335, 0.72, -0.5));
    headlamp(add, 0, 0, 0, 0.048, { m: at3(0, 0.305, 0.9, 0.35) });
    for (let i = 0; i < 6; i++) add('black', slab(0.06, 0.004, [0.42, 0.52, 0.58][min(i, 5 - i)]), at3(-0.32 + i * 0.128, 0.296, -0.08), 1.4);
    // The engine behind, its fins and its pipes, and a tank either side.
    add('iron', slab(0.13, 0.13, 0.14, 0.03), at3(0, 0.62, -1.02));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) for (const z of [-0.95, -1.09]) add('alloy', slab(0.0045, 0.062 - 0.004 * i, 0.055, 0.002), at3(s * (0.15 + i * 0.018), 0.64, z));
      add('black', pipe([[s * 0.2, 0.57, -0.95], [s * 0.22, 0.5, -1.02], [s * 0.2, 0.47, -1.16], [s * 0.19, 0.46, -1.27]], 0.021, { sides: 12 }));
      add('white', turned([[0.0001, 0.21], [0.05, 0.2], [0.085, 0.16], [0.095, 0.1], [0.095, -0.1], [0.085, -0.16], [0.05, -0.2], [0.0001, -0.21]], 'z', 26), at3(s * 0.24, 0.93, -0.88));
      for (const z of [-0.78, -0.98]) add('alloy', new THREE.TorusGeometry(0.0965, 0.005, 6, 32), at3(s * 0.24, 0.93, z));
      add('iron', pipe([[s * 0.24, 0.84, -0.88], [s * 0.13, 0.72, -0.95]], 0.012));
    }
    add('alloy', turned([[0.0001, 0.03], [0.1, 0.03], [0.11, 0.02], [0.11, -0.02], [0.1, -0.03]], 'z', 30), at3(0, 0.66, -0.87));
    // The tail: three long tubes drawn together, laced with thin ones.
    const from = [[-0.17, 0.76, -1.12], [0.17, 0.76, -1.12], [0, 0.5, -1.12]];
    const to = [[-0.035, 0.78, -2.1], [0.035, 0.78, -2.1], [0, 0.715, -2.1]];
    const on = (k, t) => from[k].map((c, j) => c + (to[k][j] - c) * t);
    for (let k = 0; k < 3; k++) {
      add('paint', pipe([on(k, 0), on(k, 1)], 0.0125, { r1: 0.0095, sides: 10 }));
      add('paint', pipe([[from[k][0] * 0.6, 0.62, -1.0], on(k, 0)], 0.012));
    }
    for (let i = 0; i < 9; i++) {
      const [t, w] = [i / 9, (i + 1) / 9];
      for (let k = 0; k < 3; k++) {
        const o = (k + 1) % 3;
        add('paint', pipe([on(k, t), on(o, t)], 0.006, { sides: 6 }));
        add('paint', pipe([on(i % 2 ? k : o, t), on(i % 2 ? o : k, w)], 0.0055, { sides: 6 }));
      }
    }
    add('iron', pipe([[0, 0.82, -1.0], [0, 0.79, -2.02]], 0.0085));
    // At its end a gearbox, a hoop to keep the grass off, and a little fin.
    add('alloy', shell((x, y, z) => rbox(x, y, z, 0.01, 0.755, -2.12, 0.045, 0.05, 0.055, 0.03), [-0.05, 0.7, -2.18], [0.07, 0.81, -2.06], 0.014, { mirrored: false }));
    add('black', pipe([[0, 0.73, -2.1], [0, 0.56, -2.2], [0, 0.48, -2.34], [0, 0.56, -2.46], [0, 0.7, -2.44]], 0.008));
    add('paint', sheet(4, 6, (u, q) => [0, 0.79 + q * 0.3, -2.06 - u * 0.13 * (1 - q * 0.35) - q * 0.12], { th: 0.012 }));
    add('white', sheet(4, 2, (u, q) => [0, 0.98 + q * 0.05, -2.128 - u * 0.105 - q * 0.02], { th: 0.0135 }));
    for (const s of [-1, 1]) add('paint', sheet(5, 3, (u, q) => [s * (0.04 + (s > 0 ? u : 1 - u) * 0.24), 0.76, -1.72 - (1 - q) * 0.12], { th: 0.009 }));
    // Up to the rotor: four struts from the cabin, a shaft, its gearbox.
    for (const s of [-1, 1]) {
      add('paint', pipe([[s * 0.47, 0.64, -0.12], [s * 0.4, 1.2, -0.13], [s * 0.05, 1.9, -0.14]], 0.0165, { sides: 12 }));
      add('paint', pipe([[s * 0.27, 0.72, -0.86], [s * 0.2, 1.35, -0.52], [s * 0.045, 1.9, -0.17]], 0.0165, { sides: 12 }));
      add('paint', pipe([[s * 0.425, 1.12, -0.13], [s * 0.232, 1.15, -0.63]], 0.0085));
    }
    add('chrome', pipe([[0, 0.76, -0.95], [0, 1.84, -0.19]], 0.013, { sides: 12 }));
    add('alloy', turned([[0.0001, -0.14], [0.05, -0.13], [0.075, -0.06], [0.075, 0.03], [0.05, 0.06], [0.035, 0.1], [0.0001, 0.1]], 'y', 26), at3(0, 1.92, -0.15));
    add('chrome', pipe([[0, 2.0, -0.15], [0, 2.1, -0.15]], 0.021, { sides: 14 }));
    add('beacon', new THREE.SphereGeometry(0.024, 14, 10), at3(0, 0.845, -2.02));
  });
  v.seat = mesh(cushion(0.21, 0.04, 0.21), v.pad, 0, 0.375, 0.27);
  const back = mesh(cushion(0.21, 0.034, 0.18), v.pad, 0, 0.59, 0.05);
  back.rotation.x = PI / 2 - 0.1;
  body.add(v.seat, back);
  benchSeat(v, -0.29, 0.42, -0.42, 0.17);
  benchSeat(v, 0.29, 0.42, -0.42, 0.17);
  // The rotor over everyone's heads, a blur when it is going round fast.
  const over = new THREE.Group();
  body.add(over);
  const rotor = new THREE.Group();
  rotor.position.set(0, 2.1, -0.15);
  over.add(rotor);
  kit(rotor, 'rotor', madeOf, (add) => {
    add('alloy', turned([[0.0001, 0.045], [0.026, 0.04], [0.034, 0.02], [0.07, 0.014], [0.07, -0.014], [0.034, -0.02], [0.03, -0.05]], 'y', 24));
    for (let i = 0; i < 4; i++) {
      const m = at3(0, 0, 0, 0, (i * PI) / 2, 0);
      add('alloy', slab(0.075, 0.013, 0.022, 0.006), m.clone().multiply(at3(0.12, 0, 0)));
      add('chrome', pipe([[0.1, -0.012, 0.045], [0.07, -0.1, 0.02]], 0.005), m);
      const wing = (from, to) => sheet(16, 10, (u, q) => {
        const a = u * PI * 2;
        const c = 0.068 * (q === 0 || q === 1 ? 0.96 : 1);
        const r = from + (to - from) * q;
        // (Round in front, sharp behind, and a little drooped.)
        return [r, sin(a) * 0.0095 * (1 - 0.65 * (cos(a) * 0.5 + 0.5)) * 1.5 - 0.018 * (r / 1.65) ** 2, cos(a) * c + 0.02];
      }, { round: true });
      add('blade', wing(0.17, 1.52), m);
      add('tip', wing(1.52, 1.65), m);
      add('tip', slab(0.002, 0.009, 0.05, 0.001), m.clone().multiply(at3(1.65, -0.018, 0.02)));
    }
  });
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.65, 64), blur);
  disc.rotation.x = -PI / 2;
  disc.position.copy(rotor.position);
  disc.userData.noShadow = true;
  disc.visible = false;
  over.add(disc);
  const tail = new THREE.Group();
  tail.position.set(0.085, 0.76, -2.12);
  kit(tail, 'tail-rotor', madeOf, (add) => {
    add('alloy', turned([[0.0001, 0.02], [0.02, 0.016], [0.024, -0.02], [0.0001, -0.022]], 'x', 16));
    for (const s of [-1, 1]) {
      add('blade', slab(0.0045, 0.105, 0.021, 0.004), at3(0, s * 0.135, 0, 0, s * 0.2));
      add('tip', slab(0.005, 0.018, 0.0215, 0.004), at3(0, s * 0.245, 0, 0, s * 0.2));
    }
  });
  body.add(tail);
  v.rotor = rotor;
  v.tailRotor = tail;
  v.over = over;
  v.animate = function () {
    const fast = ss(9, 26, this.spin ?? 0);
    disc.visible = fast > 0.02;
    blur.opacity = 0.16 * fast;
  };
  return { ...v, air: true, height: 2.2, center: 0.7, pick: 1.05, shadow: 1, seen: 160 };
}

// ---------------------------------------------------------------- balloon

const BALLOONS = [
  ['#a81c14', '#e9dfc4'],
  ['#1b4486', '#e2ab1f'],
  ['#0f6f68', '#e9dfc4', '#d9641a'],
  ['#1f6b34', '#e9dfc4'],
  ['#8e1a14', '#d9641a', '#e2ab1f', '#2f7d3c', '#1b4486', '#54307c'],
];

function balloon(id) {
  const v = base({ seat: '#6d4426', lamp: '#ffd9a0' });
  const { body } = v;
  const colours = BALLOONS[id % BALLOONS.length];
  const skin = ownOf(stuff('#ffffff', 'satin'));
  skin.side = THREE.DoubleSide;
  skin.emissive = new THREE.Color('#ff9a4a');
  skin.emissiveIntensity = 0;
  v.owned.push(skin);
  const madeOf = plain(v, lacquer(colours[0]), { cane: stuff('#a98a5e', 'straw'), suede: hide('#5b3a24'), rope: stuff('#c9b483', 'straw'), sleeve: stuff('#3a2a20', 'cloth'), cloth: skin, floor: stuff('#8d6a48', 'wood') });
  // Round the basket: an oblong with its corners rounded, from the middle of
  // its front.
  const round = (u, grow = 0) => {
    const [w, l, r] = [0.83 + grow, 0.955 + grow, 0.2];
    const sides = [w - r, (PI / 2) * r, 2 * (l - r), (PI / 2) * r, 2 * (w - r), (PI / 2) * r, 2 * (l - r), (PI / 2) * r, w - r];
    let q = u * sides.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < 8 && q > sides[k]) q -= sides[k++];
    const turn = (cx, cz, a0) => {
      const a = a0 + q / r;
      return [cx + sin(a) * r, cz + cos(a) * r];
    };
    const c = [w - r, l - r];
    const at = [() => [q, l], () => turn(c[0], c[1], 0), () => [w, c[1] - q], () => turn(c[0], -c[1], PI / 2), () => [c[0] - q, -l], () => turn(-c[0], -c[1], PI), () => [-w, -c[1] + q], () => turn(-c[0], c[1], PI * 1.5), () => [-c[0] + q, l]][k]();
    return [at[0], at[1] - 0.025];
  };
  kit(body, 'balloon', madeOf, (add) => {
    // Canes woven over and under stakes, all the way round.
    const stakes = 84;
    const rows = 24;
    for (const inside of [0, 1]) {
      add('cane', sheet(stakes * 2, rows * 3, (u, q) => {
        const j = min(rows - 1, Math.floor(q * rows + 1e-6));
        const f = q * rows - j;
        const i = Math.round(u * stakes * 2);
        const over = i % 2 ? 0 : (i / 2 + j) % 2 ? 1 : -1;
        const bulge = sin(max(0.12, min(0.88, f)) * PI);
        const out = (over * 0.0085 + 0.006) * bulge * (inside ? -1 : 1) - (inside ? 0.022 : 0);
        const y = 0.05 + q * 0.62;
        const [x, z] = round(inside ? 1 - (u % 1) : u % 1, out + 0.02 * sin(q * PI));
        return [x, y, z];
      }, { round: true, tint: (u, q) => {
        const f = (q * rows) % 1;
        const j = Math.floor(q * rows + 1e-6);
        return (0.62 + 0.45 * ss(0, 0.4, min(f, 1 - f))) * (0.86 + 0.24 * abs(sin(j * 12.9)));
      } }));
    }
    const ring = (y, grow, n = 72) => Array.from({ length: n }, (_, i) => {
      const [x, z] = round(i / n, grow);
      return [x, y, z];
    });
    // A roll of leather round the top, laced on; a band of it round the foot.
    add('suede', pipe(ring(0.7, -0.012), 0.043, { closed: true, per: 2, sides: 12 }));
    for (let i = 0; i < 64; i++) {
      const [x, z] = round((i + 0.5) / 64, 0.012);
      add('rope', new THREE.TorusGeometry(0.0445, 0.0042, 5, 14), at3(...[x, 0.7, z].map((c, k) => (k === 1 ? c : c * 0.984)), 0, Math.atan2(x, z) + PI / 2, 0));
    }
    add('suede', sheet(120, 3, (u, q) => {
      const [x, z] = round(u % 1, 0.028 - 0.01 * abs(q - 0.5));
      return [x, 0.015 + q * 0.1, z];
    }, { round: true, th: 0.004 }));
    for (const s of [-1, 1]) add('floor', slab(0.055, 0.03, 0.9, 0.012), at3(s * 0.45, 0.012, -0.02), 0.6);
    for (let i = 0; i < 9; i++) add('floor', slab(0.086, 0.012, 0.88, 0.005), at3(-0.72 + i * 0.18, 0.066, -0.02), 0.8 + ((i * 5) % 4) * 0.06);
    // Loops of rope to hold on to, inside and out.
    for (const s of [-1, 1]) for (const z of [-0.5, 0.45]) add('rope', pipe([[s * 0.875, 0.46, z - 0.09], [s * 0.915, 0.4, z - 0.07], [s * 0.925, 0.37, z], [s * 0.915, 0.4, z + 0.07], [s * 0.875, 0.46, z + 0.09]], 0.011));
    // Bottles of gas, strapped in at the back.
    for (const s of [-1, 1]) {
      add('alloy', turned([[0.0001, 0.6], [0.045, 0.59], [0.08, 0.56], [0.092, 0.52], [0.092, 0.1], [0.08, 0.075], [0.0001, 0.075]], 'y', 26), at3(s * 0.68, 0, -0.8));
      add('alloy', turned([[0.05, 0.64], [0.055, 0.64], [0.055, 0.585], [0.05, 0.585]], 'y', 22), at3(s * 0.68, 0, -0.8), 0.8);
      add('red', turned([[0.0001, 0.655], [0.022, 0.652], [0.022, 0.635], [0.0001, 0.63]], 'y', 14), at3(s * 0.68, 0, -0.8));
      for (const y of [0.25, 0.45]) add('suede', turned([[0.0925, y - 0.016], [0.0955, y - 0.014], [0.0955, y + 0.014], [0.0925, y + 0.016]], 'y', 26), at3(s * 0.68, 0, -0.8));
      add('black', pipe([[s * 0.68, 0.64, -0.8], [s * 0.72, 0.8, -0.84], [s * 0.66, 1.2, -0.72], [s * 0.3, 1.6, -0.3], [s * 0.1, 1.63, -0.03]], 0.009));
    }
    add('floor', slab(0.13, 0.09, 0.12, 0.02), at3(0, 0.165, -0.335));
    // An altimeter hung where the pilot sees it.
    add('floor', slab(0.09, 0.055, 0.02, 0.012), at3(0.4, 0.8, 0.88));
    dial(add, 0.36, 0.8, 0.86, 0.032);
    dial(add, 0.44, 0.8, 0.86, 0.032, 0, 1.9);
  });
  v.seat = mesh(cushion(0.23, 0.04, 0.22), v.pad, 0, 0.255, 0.53);
  const back = mesh(cushion(0.23, 0.034, 0.17), v.pad, 0, 0.46, 0.3);
  back.rotation.x = PI / 2 - 0.1;
  body.add(v.seat, back);
  kit(body, 'balloon-stools', madeOf, (add) => {
    add('cane', slab(0.21, 0.07, 0.2, 0.03), at3(0, 0.145, 0.53));
    for (const [x, z] of [[-0.33, -0.05], [0.33, -0.05], [-0.33, -0.62], [0.33, -0.62]]) add('cane', slab(0.18, 0.07, 0.19, 0.03), at3(x, 0.145, z - 0.04));
  });
  for (const [x, z] of [[-0.33, -0.05], [0.33, -0.05], [-0.33, -0.62], [0.33, -0.62]]) benchSeat(v, x, 0.3, z, 0.18, 0.15);
  // Up over everyone: four poles, the burners on their frame, wires, and the
  // balloon itself.
  const over = new THREE.Group();
  body.add(over);
  kit(over, 'balloon-over', madeOf, (add) => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      add('sleeve', pipe([[x * 0.77, 0.7, z * 0.88 - 0.02], [x * 0.62, 1.15, z * 0.66 - 0.01], [x * 0.36, 1.62, z * 0.34]], 0.0215, { sides: 12 }));
      add('chrome', pipe([[x * 0.36, 1.6, z * 0.34], [x * 0.33, 1.66, z * 0.31]], 0.026, { sides: 12 }));
      for (const k of [-1, 1]) add('alloy', pipe([[x * 0.33, 1.68, z * 0.31], [x * (0.4 - 0.12 * k) - z * k * 0.02, 2.12, z * (0.38 + 0.05 * k)]], 0.0045, { sides: 6 }));
    }
    add('alloy', hoopOf(0.33, 0.31, 0.06, 0.018), at3(0, 1.67, 0, PI / 2));
    for (const s of [-1, 1]) {
      add('alloy', pipe([[s * 0.33, 1.67, 0], [s * 0.14, 1.67, 0]], 0.0135));
      // A burner: a can, and the pipe its gas is warmed in wound round it.
      add('alloy', turned([[0.055, 1.6], [0.062, 1.6], [0.07, 1.82], [0.075, 1.83], [0.068, 1.83], [0.05, 1.64], [0.0001, 1.64]], 'y', 28), at3(s * 0.085, 0, 0));
      add('chrome', pipe(Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * PI * 2 * 5;
        return [s * 0.085 + cos(a) * 0.079, 1.67 + (i / 60) * 0.13, sin(a) * 0.079];
      }), 0.0085, { per: 2, sides: 7 }));
      add('brass', turned([[0.0001, 1.56], [0.026, 1.56], [0.03, 1.6], [0.0001, 1.605]], 'y', 16), at3(s * 0.085, 0, 0));
      add('red', pipe([[s * 0.085, 1.57, 0.02], [s * 0.1, 1.55, 0.09], [s * 0.1, 1.53, 0.16]], 0.007));
    }
  });
  // Its fire, twice as tall as it is told to be when it roars.
  const flame = new THREE.Group();
  flame.position.set(0, 1.8, 0);
  for (const s of [-1, 1]) {
    const f = jet(0.075, 0.62);
    f.position.x = s * 0.085;
    f.rotation.x = PI;
    flame.add(f);
  }
  over.add(flame);
  v.flame = flame;
  const envelope = new THREE.Group();
  envelope.position.set(0, 3.4, 0);
  envelope.scale.set(1.3, 1.25, 1.3);
  const GORES = 24;
  kit(envelope, `envelope|${id % BALLOONS.length}`, madeOf, (add) => {
    const lit = colours.map(lin);
    // (Down its side from the top: how wide, how high.)
    const side = new THREE.CatmullRomCurve3([[0, 1.02], [0.24, 1.0], [0.5, 0.915], [0.76, 0.73], [0.94, 0.45], [1.0, 0.12], [0.93, -0.22], [0.76, -0.53], [0.56, -0.79], [0.4, -0.97], [0.32, -1.05]].map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    const line = side.getSpacedPoints(48);
    add('cloth', sheet(GORES * 6, 48, (u, q) => {
      const p = line[Math.round((1 - q) * 48)];
      const a = u * PI * 2;
      // (Each gore blown out between its tapes, and between its own seams.)
      const g = (u * GORES) % 1;
      const k = 1 + 0.045 * sin(g * PI) ** 0.8 * ss(0, 0.25, p.x) - 0.004 * abs(sin((1 - q) * 48 * 0.5 * PI)) * ss(0.2, 0.5, p.x);
      return [sin(a) * p.x * k, p.y, cos(a) * p.x * k];
    }, { round: true, tint: (u, q) => {
      const g = Math.floor(((u % 1) + 1e-4) * GORES);
      const f = ((u % 1) * GORES) % 1;
      const row = Math.floor((1 - q) * 12);
      const c = lit[(lit.length > 3 ? g : g + (row % 6 === 2 || row % 6 === 5 ? 1 : 0)) % lit.length];
      const tape = f < 0.02 || f > 0.98 ? 0.45 : 1;
      return c.map((w) => w * tape * (q > 0.985 ? 0.8 : 1));
    } }));
    // The skirt round its mouth, open where the fire goes up.
    add('sleeve', sheet(48, 5, (u, q) => {
      const a = u * PI * 2;
      const r = 0.325 + 0.025 * (1 - q) + 0.01 * sin(u * PI * 2 * GORES);
      return [sin(a) * r, -1.05 - (1 - q) * 0.17, cos(a) * r];
    }, { round: true, th: 0.004 }), null, lin('#d8cdb2').map((c) => c * 6));
  });
  over.add(envelope);
  v.envelope = envelope;
  v.over = over;
  v.animate = function () {
    skin.emissiveIntensity = this.flame.visible ? 0.1 + Math.random() * 0.05 : 0;
  };
  return { ...v, air: true, height: 4.6, center: 1.4, pick: 1.4, shadow: 1, seen: 220 };
}

// ------------------------------------------------------ the paint van

const VANS = ['#d9d3c2', '#5f8fb0', '#cf9b2a', '#7b6aa6'];
const vanCab = (x, y, z) => smax(rbox(x, y, z, 0, 0.98, -0.12, 0.375, 0.44, 0.36, 0.06), 0.55 - y, 0.03);
function vanSkin(x, y, z) {
  const ax = abs(x);
  const wide = 0.43 - 0.05 * ss(0.45, 0.85, z) - 0.2 * (y - 0.55) ** 2;
  // A round nose, a cab open at the top, a bed behind.
  const high = z > 0.2 ? 0.815 - 0.1 * ss(0.25, 0.88, z) : z > -0.5 ? 0.86 : 0.7;
  let d = smax(smax(ax - wide, y - high + 0.3 * x * x, 0.07), 0.24 - y, 0.05);
  d = smax(d, smax(z - 0.8 + 0.5 * x * x + 0.8 * (y - 0.5) ** 2, -z - 0.86, 0.02), 0.09);
  d = smin(d, arch(ax, y, z, 0.42, 0.19, 0.55, 0.275, 0.08), 0.06);
  d = smax(d, -drumX(ax, y, z, 0.54, 0.19, 0.55, 0.225, 0.2, 0.02), 0.013);
  // (Cut up behind, for the roller to go under.)
  d = smax(d, -rbox(x, y, z, 0, 0.18, -0.62, 0.6, 0.27, 0.34, 0.08), 0.02);
  d = smax(d, -rbox(x, y, z, 0, 0.85, -0.72, 0.36, 0.22, 0.2, 0.03), 0.012);
  return smax(d, -vanCab(x, y, z), 0.02);
}

function paintvan(id) {
  const v = base({ seat: '#6d4426' });
  const { body } = v;
  const beacon = lampGlass('#d9720f', '#ff8a1c', 4);
  v.owned.push(beacon);
  const madeOf = plain(v, lacquer(VANS[id % VANS.length]), { beacon, drum: stuff('#5b7f94', 'iron'), nap: stuff('#e9e4d4', 'wool'), wetred: lacquer('#b01c14'), wetblue: lacquer('#1b56a0'), wetyellow: lacquer('#dca21a'), wetgreen: lacquer('#2a7a3a'), tin: alloy('#c6c9cc', 0.28) });
  v.wheels = [-1, 1].map((s) => wheelOn(body, s * 0.45, 0.19, 0.55, 0.19, 0.115, { key: 'van', madeOf, face: (add, o) => steelRim(add, o, { holes: 0, nuts: 5, capR: 0.5, dish: 0.25 }) }));
  for (const s of [-1, 1]) v.wheels.push(wheelOn(body, s * 0.45, 0.13, -0.18, 0.13, 0.085, { key: 'van', madeOf, face: (add, o) => steelRim(add, o, { holes: 0, nuts: 5, capR: 0.5, dish: 0.25 }) }));
  kit(body, 'paintvan', madeOf, (add) => {
    const inCab = (x, y, z) => vanCab(x, y, z) < 0.004 && y < 0.83;
    add('paint', shell(vanSkin, [-0.51, 0.16, -0.88], [0.51, 0.88, 0.82], 0.0235, { tint: (x, y, z) => (inCab(x, y, z) ? [0.13, 0.115, 0.1] : y < 0.26 || (abs(x) < 0.46 && drumX(abs(x), y, z, 0.54, 0.19, 0.55, 0.225, 0.2, 0.02) < 0.002) || rbox(x, y, z, 0, 0.18, -0.62, 0.6, 0.27, 0.34, 0.08) < 0.002 ? 0.12 : 1) }));
    for (const s of [-1, 1]) {
      add('paint', seam(vanSkin, arched(0.52 * s, 0.19, 0.55, 0.236), 0.0095, { per: 3, sides: 8, proud: 0.0005 }));
      // A band of white, and dabs of every colour down its side.
      add('white', laid(vanSkin, 36, 3, (u, q) => [s * 0.5, 0.62 + (s > 0 ? 0.5 - q : q - 0.5) * 0.085, -0.47 + u * 0.72], { proud: 0.004 }));
      ['wetred', 'wetyellow', 'wetgreen', 'wetblue'].forEach((c, i) => {
        const [y, z, r] = [0.615 + 0.012 * sin(i * 2.3), -0.36 + i * 0.155, 0.045 + 0.007 * cos(i * 3.1)];
        add(c, laid(vanSkin, 48, 4, (u, q) => {
          const a = u * PI * 2 * s;
          // (A splash: a ragged edge, and a run down from it.)
          const w = r * (1 + 0.1 * sin(a * 4 + i) + 0.05 * sin(a * 7 + i * 2)) * q;
          const run = max(0, -sin(a + 0.2 * sin(i))) ** 40 * 0.075 * q;
          return [s * 0.5, y + sin(a) * w - run, z + cos(a) * w];
        }, { proud: 0.0072 }));
      });
      headlamp(add, s * 0.26, 0.58, 0.775, 0.062);
      headlamp(add, s * 0.33, 0.44, 0.76, 0.02, { lens: 'amber' });
      headlamp(add, 0, 0, 0, 0.026, { lens: 'red', m: at3(s * 0.35, 0.61, -0.862, 0, PI) });
      add('black', seam(vanSkin, [[s * 0.5, 0.82, 0.19], [s * 0.5, 0.5, 0.19], [s * 0.5, 0.36, 0.17], [s * 0.5, 0.33, 0.1], [s * 0.5, 0.33, -0.14], [s * 0.5, 0.36, -0.21], [s * 0.5, 0.5, -0.24], [s * 0.5, 0.82, -0.25]], 0.0032, { per: 7, proud: 0.0008, sides: 5 }));
      add('chrome', slab(0.006, 0.008, 0.034), at3(s * 0.435, 0.72, -0.17));
      add('chrome', pipe([[s * 0.36, 0.83, 0.3], [s * 0.43, 0.91, 0.31], [s * 0.46, 0.95, 0.31]], 0.0055));
      add('chrome', turned([[0.0001, 0.018], [0.026, 0.012], [0.038, 0.0], [0.039, -0.004], [0.0001, -0.004]], 'z', 20), at3(s * 0.465, 0.97, 0.308, 0, PI));
      add('iron', pipe([[s * 0.36, 0.42, -0.42], [s * 0.45, 0.32, -0.5], [s * 0.47, 0.19, -0.57]], 0.0165));
    }
    // A badge and a mouth on its nose; a bumper.
    add('chrome', turned([[0.0001, 0.01], [0.045, 0.006], [0.05, 0], [0.05, -0.01]], 'z', 26), at3(0, 0.66, 0.79, -0.25));
    for (let i = 0; i < 5; i++) add('black', laid(vanSkin, 12, 1, (u, q) => [(u * 2 - 1) * (0.15 - i * 0.008), 0.4 + i * 0.024 + q * 0.011, 0.9], { proud: 0.0018 }));
    bumper(add, 0.43, 0.29, 0.85, 1, { bow: 0.35, high: 0.028 });
    for (const s of [-1, 1]) add('black', slab(0.012, 0.012, 0.05), at3(s * 0.2, 0.29, 0.79));
    windscreen(add, 0, 0.975, 0.275, 0.33, 0.145, 0.22, 0.05, 0.0095);
    add('chrome', slab(0.005, 0.145, 0.005), at3(0, 0.975, 0.276, -0.22));
    for (const x of [-0.19, 0.08]) add('black', pipe([[x, 0.83, 0.315], [x + 0.05, 0.9, 0.3], [x + 0.11, 1.0, 0.277]], 0.0036, { sides: 5 }));
    add('wood', slab(0.33, 0.035, 0.008, 0.006), at3(0, 0.8, 0.235, 0.2));
    dial(add, 0, 0.803, 0.224, 0.028, -0.2);
    dial(add, 0.09, 0.803, 0.224, 0.02, -0.2, 1.8);
    wheelIn(add, 'paintvan');
    add('black', pipe([[0, 1.11, -0.015], [0, 0.8, 0.17]], 0.013));
    add('wood', slab(0.3, 0.13, 0.2, 0.02), at3(0, 0.7, -0.25), 0.55);
    // The bed: planks, a barrel, tins of paint with drips down them, a ladder.
    for (let i = 0; i < 7; i++) add('wood', slab(0.047, 0.006, 0.175, 0.003), at3(-0.3 + i * 0.1, 0.637, -0.71), 0.7 + ((i * 3) % 4) * 0.07);
    add('drum', turned([[0.0001, 0.64], [0.125, 0.64], [0.13, 0.65], [0.125, 0.66], [0.125, 0.76], [0.132, 0.768], [0.125, 0.776], [0.125, 0.88], [0.132, 0.888], [0.125, 0.896], [0.125, 0.99], [0.131, 1.0], [0.12, 1.004], [0.118, 0.985], [0.0001, 0.985]], 'y', 34), at3(-0.17, 0, -0.71));
    add('wetblue', turned([[0.0001, 0.994], [0.022, 0.994], [0.026, 0.986]], 'y', 14), at3(-0.12, 0, -0.71));
    ['wetred', 'wetyellow', 'wetgreen'].forEach((c, i) => {
      const [x, z] = [[0.08, -0.63], [0.22, -0.65], [0.15, -0.79]][i];
      add('tin', turned([[0.0001, 0.642], [0.056, 0.642], [0.058, 0.65], [0.056, 0.655], [0.056, 0.755], [0.06, 0.762], [0.057, 0.768], [0.05, 0.764]], 'y', 26), at3(x, 0, z));
      add(c, turned([[0.0001, 0.76], [0.05, 0.76]], 'y', 26), at3(x, 0, z));
      add(c, turned([[0.0575, 0.752], [0.0605, 0.763], [0.0575, 0.769]], 'y', 26), at3(x, 0, z));
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3 + i;
        const l = 0.02 + 0.05 * abs(sin(k * 2.7 + i));
        add(c, pipe([[x + cos(a) * 0.0575, 0.757, z + sin(a) * 0.0575], [x + cos(a) * 0.0578, 0.757 - l, z + sin(a) * 0.0578]], 0.0052, { sides: 6, r1: 0.0065 }));
      }
      add('iron', pipe([[x - 0.057, 0.745, z], [x - 0.05, 0.70, z + 0.045], [x, 0.685, z + 0.062], [x + 0.05, 0.70, z + 0.045], [x + 0.057, 0.745, z]], 0.0022, { sides: 5 }));
    });
    // Pipes from the barrel down to a bar of jets over the roller.
    add('black', pipe([[-0.17, 0.99, -0.8], [-0.17, 1.04, -0.86], [-0.17, 0.9, -0.91], [-0.17, 0.55, -0.91], [-0.16, 0.48, -0.86]], 0.0135));
    add('tin', pipe([[-0.4, 0.47, -0.79], [0.4, 0.47, -0.79]], 0.0135));
    for (let i = 0; i < 7; i++) add('brass', turned([[0.0001, -0.026], [0.006, -0.024], [0.01, 0.0], [0.008, 0.012]], 'y', 12), at3(-0.345 + i * 0.115, 0.45, -0.785));
    add('black', pipe([[0.3, 0.68, -0.83], [0.3, 1.22, -0.84]], 0.011));
    add('black', turned([[0.04, -0.01], [0.044, 0.0], [0.044, 0.012], [0.0001, 0.014]], 'y', 22), at3(0.3, 1.225, -0.84));
    add('beacon', turned([[0.036, 0.0], [0.037, 0.04], [0.028, 0.064], [0.0001, 0.073]], 'y', 22), at3(0.3, 1.236, -0.84));
  });
  v.seat = mesh(cushion(0.25, 0.04, 0.2), v.pad, 0, 0.872, -0.24);
  const back = mesh(cushion(0.25, 0.034, 0.17), v.pad, 0, 1.06, -0.44);
  back.rotation.x = PI / 2 - 0.08;
  body.add(v.seat, back);
  v.beacon = beacon;
  // The roller behind, thick with wool, wet with paint at one end and another.
  const roller = new THREE.Group();
  roller.position.set(0, 0.2, -0.57);
  kit(roller, 'paint-roller', madeOf, (add) => {
    add('nap', sheet(72, 40, (u, q) => {
      const a = u * PI * 2;
      const r = 0.195 - 0.012 * (abs(q - 0.5) > 0.49 ? 1 : 0) + 0.0035 * sin(u * 251 + q * 97) * sin(q * 173 - u * 60);
      return [(0.5 - q) * 0.84, cos(a) * -r, sin(a) * r];
    }, { round: true, tint: (u, q) => {
      const w = q * 4 + 0.25 * sin(u * PI * 2 * 3) + 0.12 * sin(u * PI * 2 * 7 + 1);
      const c = [lin('#b01c14'), lin('#dca21a'), lin('#2a7a3a'), lin('#1b56a0')][max(0, min(3, Math.floor(w)))];
      return c.map((k) => k * 1.5);
    } }));
    for (const s of [-1, 1]) {
      add('tin', turned([[0.19, 0], [0.19, s * 0.006], [0.05, s * 0.01], [0.045, s * 0.03], [0.0001, s * 0.03]], 'x', 30), at3(s * 0.418, 0, 0));
      for (let i = 0; i < 5; i++) add('black', new THREE.SphereGeometry(1, 10, 8), at3(s * 0.4255, cos((i / 5) * PI * 2) * 0.12, sin((i / 5) * PI * 2) * 0.12, 0, 0, 0, [0.004, 0.026, 0.026]), 0.5);
    }
  });
  body.add(roller);
  v.roller = roller;
  return { ...v, height: 1.45, center: 0.6, pick: 0.9, shadow: 0.9, seen: 110 };
}

export const VEHICLES = { car, bus, kart, mower, boat, ferry, digger, minecart, scooter, sled, hoop, rope, helicopter, balloon, paintvan };
