// The room the Catching Sticks machine stands in (stage.js): white panels, a
// cupboard of birch with a door in it, darker wood beyond, carpet, lamps in
// the ceiling, a round yellow table, and the sign that says how to play. All
// of it measured out in plan.js.
import * as THREE from '../../../vendor/three.module.js';
import { RoundedBoxGeometry } from '../../../vendor/three-addons/geometries/RoundedBoxGeometry.js';
import { DOOR, LAMPS, POSTER, ROOM, TABLE, WOOD } from './plan.js';
import { roomMaterial, thingMaterial } from './stuff.js';

const KOREAN = '"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';

// A picture drawn by hand, w by h dots.
export function drawing(w, h, draw, { srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Which two of a shape's measures run along the surface it is on.
const ALONG = { floor: [0, 2], ceiling: [0, 2], back: [0, 1], wood: [0, 1], left: [2, 1], right: [2, 1] };
function placed(geometry, sheet) {
  const [a, b] = ALONG[sheet];
  const p = geometry.attributes.position;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    out[i * 3] = p.getComponent(i, a);
    out[i * 3 + 1] = p.getComponent(i, b);
  }
  geometry.setAttribute('aPlace', new THREE.BufferAttribute(out, 3));
  return geometry;
}

// A flat piece facing one way: 'z' (towards us), 'x', '-x', 'y' or '-y'.
function sheetOf(way, u0, u1, v0, v1, at) {
  const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0);
  const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  if (way === 'z') return g.translate(u, v, at);
  if (way === 'x') return g.rotateY(Math.PI / 2).translate(at, v, u);
  if (way === '-x') return g.rotateY(-Math.PI / 2).translate(at, v, u);
  return g.rotateX(way === 'y' ? -Math.PI / 2 : Math.PI / 2).translate(u, at, v);
}

// A dark line along a seam, as thin as it is from wherever it is seen.
const LINE = (d, wide, deep) => `{ float d_ = abs(${d}); float aa_ = max(fwidth(${d}), 1e-5); diffuseColor.rgb *= 1.0 - ${deep.toFixed(2)} * (1.0 - smoothstep(${wide.toFixed(4)} - 0.5 * aa_, ${wide.toFixed(4)} + 0.5 * aa_, d_)) * min(1.0, ${(wide * 2).toFixed(4)} / aa_ + 0.15); }`;
// The white panels: sheets of board a little under a metre wide, one on top
// of another, and never quite the same white.
const PANELS = /* glsl */ `
  {
    vec2 p_ = vPlace.xy;
    float low_ = step(p_.y, 0.79);
    float wide_ = 0.93;
    float u_ = p_.x + 0.37 * low_ + 40.0 * wide_;
    float k_ = floor(u_ / wide_) + 31.0 * low_;
    float x_ = (fract(u_ / wide_ + 0.5) - 0.5) * wide_;
    diffuseColor.rgb *= 0.975 + 0.035 * fract(sin(k_ * 12.9898) * 43758.5453);
    ${LINE('x_', 0.0016, 0.55)}
    float y_ = p_.y - 0.79;
    ${LINE('y_', 0.0016, 0.6)}
  }`;
// (Skirting and dust where a wall meets the floor.)
const FOOT = 'diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.035, 0.0, vPlace.y);';
// (White walls, as a camera has them: the brighter the nearer the lamps.)
const WALL = `${PANELS}${FOOT} diffuseColor.rgb *= mix(0.7, 1.14, smoothstep(0.0, 2.5, vPlace.y));`;

function sign(g, w, h) {
  // Take care: electricity. (As on any such cupboard door here.)
  g.fillStyle = '#f4f2ea';
  g.fillRect(0, 0, w, h);
  const s = w / 200;
  const tri = (r, y) => {
    g.beginPath();
    g.moveTo(100 * s, (y - r) * s);
    g.lineTo((100 + r * 1.02) * s, (y + r * 0.78) * s);
    g.lineTo((100 - r * 1.02) * s, (y + r * 0.78) * s);
    g.closePath();
  };
  g.lineJoin = 'round';
  tri(74, 98);
  g.fillStyle = '#17171a';
  g.strokeStyle = '#17171a';
  g.lineWidth = 12 * s;
  g.stroke();
  g.fill();
  tri(60, 98);
  g.fillStyle = '#f6c417';
  g.fill();
  g.fillStyle = '#17171a';
  g.beginPath();
  for (const [i, [x, y]] of [[108, 56], [84, 104], [101, 101], [90, 138], [120, 90], [103, 93]].entries()) (i ? g.lineTo : g.moveTo).call(g, x * s, y * s);
  g.fill();
  g.fillStyle = '#f6c417';
  g.fillRect(0, 176 * s, w, 72 * s);
  g.fillStyle = '#17171a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${40 * s}px ${KOREAN}`;
  g.fillText('감전주의', w / 2, 204 * s);
  g.font = `700 ${13 * s}px Helvetica, Arial, sans-serif`;
  g.fillText('Caution: electric shock', w / 2, 236 * s);
}

// How to play, on a poster by the machine.
function poster(g, w, h) {
  const s = w / 620;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1d2f8f');
  sky.addColorStop(0.55, '#2b4fc4');
  sky.addColorStop(1, '#16225f');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 9; i++) {
    g.save();
    g.translate(w * 0.5, 300 * s);
    g.rotate((i / 9) * Math.PI * 2);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-90 * s, -900 * s);
    g.lineTo(90 * s, -900 * s);
    g.fill();
    g.restore();
  }
  g.font = `900 ${118 * s}px ${KOREAN}`;
  g.lineWidth = 20 * s;
  g.lineJoin = 'round';
  g.strokeStyle = '#0c1440';
  g.strokeText('캐칭스틱', w / 2, 150 * s);
  g.fillStyle = '#ffd531';
  g.fillText('캐칭스틱', w / 2, 150 * s);
  g.font = `800 ${44 * s}px Helvetica, Arial, sans-serif`;
  g.fillStyle = '#ffffff';
  g.fillText('CATCHING STICKS', w / 2, 248 * s);
  // (The machine, drawn simply: the arc, its sticks, and two hands.)
  g.save();
  g.translate(w / 2, 560 * s);
  g.strokeStyle = '#10131f';
  g.lineWidth = 34 * s;
  g.beginPath();
  g.arc(0, 0, 200 * s, Math.PI, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 24; i++) {
    const a = Math.PI + ((i + 0.5) / 24) * Math.PI;
    g.fillStyle = ['#ff5a5f', '#ffd531', '#57e08a', '#5cc8ff'][i % 4];
    g.beginPath();
    g.arc(Math.cos(a) * 200 * s, Math.sin(a) * 200 * s, 6 * s, 0, 7);
    g.fill();
  }
  g.lineCap = 'round';
  for (const [x, y, t] of [[-150, -70, 0], [-90, -130, 0.05], [-30, -40, -0.25], [40, -150, 0], [100, -125, -0.04], [152, -66, 0]]) {
    g.save();
    g.translate(x * s, y * s);
    g.rotate(t);
    g.strokeStyle = '#f4f6ff';
    g.lineWidth = 17 * s;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 92 * s);
    g.stroke();
    g.restore();
  }
  g.restore();
  const steps = [
    ['1', '아래 버튼을 눌러요', 'Press the bottom button'],
    ['2', '스틱 열 개를 붙여요', 'Put the ten sticks up'],
    ['3', '위 버튼을 누르고 잡아요!', 'Press the top one, and catch!'],
  ];
  steps.forEach(([n, ko, en], i) => {
    const y = (740 + i * 190) * s;
    g.fillStyle = 'rgba(255,255,255,0.94)';
    g.beginPath();
    g.roundRect(44 * s, y - 76 * s, w - 88 * s, 152 * s, 26 * s);
    g.fill();
    g.fillStyle = ['#2bb673', '#f2a51f', '#e8413c'][i];
    g.beginPath();
    g.arc(118 * s, y, 44 * s, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `900 ${56 * s}px Helvetica, Arial, sans-serif`;
    g.fillText(n, 118 * s, y + 3 * s);
    g.textAlign = 'left';
    g.fillStyle = '#18214f';
    g.font = `800 ${43 * s}px ${KOREAN}`;
    g.fillText(ko, 184 * s, y - 24 * s, w - 250 * s);
    g.fillStyle = '#5a6285';
    g.font = `600 ${28 * s}px Helvetica, Arial, sans-serif`;
    g.fillText(en, 186 * s, y + 34 * s, w - 250 * s);
    g.textAlign = 'center';
  });
}

// The little window in the cupboard's door with a meter behind it.
function meter(g, w, h) {
  g.fillStyle = '#8f9497';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#5d6367';
  g.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  g.fillStyle = '#dfe2e0';
  g.fillRect(w * 0.2, h * 0.16, w * 0.6, h * 0.42);
  g.fillStyle = '#2c3135';
  g.fillRect(w * 0.27, h * 0.24, w * 0.46, h * 0.15);
  g.fillStyle = '#c7cbca';
  g.font = `600 ${h * 0.11}px Menlo, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('04281', w / 2, h * 0.32);
  g.fillStyle = '#9aa0a2';
  for (let i = 0; i < 4; i++) g.fillRect(w * (0.24 + i * 0.14), h * 0.68, w * 0.09, h * 0.12);
  const shine = g.createLinearGradient(0, 0, w, h);
  shine.addColorStop(0.3, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  shine.addColorStop(0.62, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.fillRect(0, 0, w, h);
}

export function makeRoom() {
  const group = new THREE.Group();
  group.name = 'room';
  group.rotation.y = ROOM.turn;
  const add = (geometry, material, sheet = null, { casts = false } = {}) => {
    const m = new THREE.Mesh(sheet ? placed(geometry, sheet) : geometry, material);
    m.castShadow = casts;
    m.receiveShadow = !sheet;
    group.add(m);
    return m;
  };
  const made = [];
  const own = (m) => (made.push(m), m);
  const { left, right, back, front, high } = ROOM;
  const white = own(roomMaterial('panel', 'back', { unevenly: WALL, gloss: 0 }));
  const birch = own(roomMaterial('birch', 'wood', { unevenly: `{ float s_ = vPlace.y - 2.33; ${LINE('s_', 0.0014, 0.6)} }${FOOT}` }));
  const dark = { color: '#8d8580', unevenly: `{ float s_ = (fract(vPlace.x / 0.61 + 0.5) - 0.5) * 0.61; ${LINE('s_', 0.0014, 0.6)} float t_ = vPlace.y - 1.22; ${LINE('t_', 0.0014, 0.5)} }${FOOT}` };

  // ------------------------------------------------- floor, walls, ceiling
  add(sheetOf('y', left, right, back, front, 0), own(roomMaterial('carpet', 'floor', { tint: 0.4, gloss: 0 })), 'floor');
  add(sheetOf('z', left, WOOD.left, 0, high, back), white, 'back');
  add(sheetOf('z', WOOD.right, right, 0, high, back), own(roomMaterial('birch', 'back', dark)), 'back');
  add(sheetOf('x', back, front, 0, high, left), own(roomMaterial('panel', 'left', { unevenly: WALL, shades: 0, gloss: 0 })), 'left');
  add(sheetOf('-x', back, front, 0, high, right), own(roomMaterial('birch', 'right', { ...dark, shades: 0 })), 'right');
  add(sheetOf('-y', left, right, back, front, high), own(roomMaterial('panel', 'ceiling', { shades: 0, gloss: 0, tint: 0.5, unevenly: `{ vec2 c_ = (fract(vPlace.xy / 0.6) - 0.5) * 0.6; c_ = 0.3 - abs(c_); ${LINE('c_.x', 0.004, 0.35)} ${LINE('c_.y', 0.004, 0.35)} }` })), 'ceiling');
  // (Behind whoever looks: seen only in what shines.)
  const behind = new THREE.PlaneGeometry(right - left, high).rotateY(Math.PI).translate((left + right) / 2, high / 2, front);
  add(behind, own(roomMaterial('panel', 'back', { shades: 0, tint: 0.3 })), 'back');
  // The lamps: as bright as they are, which is white as anything.
  const lamps = [];
  for (const l of LAMPS) {
    const m = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.985, 0.95) }));
    m.userData.lum = l.lum;
    lamps.push(m);
    add(sheetOf('-y', l.x0, l.x1, l.z0, l.z1, high - 0.004), m);
  }

  // ------------------------------------------------- the cupboard
  const out = back + WOOD.out;
  add(sheetOf('z', WOOD.left, WOOD.right, 0, high, out), birch, 'wood');
  const sides = own(roomMaterial('birch', 'wood', { color: '#d8d8d8', shades: 0 }));
  for (const x of [WOOD.left, WOOD.right]) add(sheetOf(x === WOOD.left ? '-x' : 'x', back, out, 0, high, x), sides, 'wood');
  const [dw, dh] = [DOOR.right - DOOR.left, DOOR.high - DOOR.low];
  const [dx, dy] = [(DOOR.left + DOOR.right) / 2, (DOOR.low + DOOR.high) / 2];
  // (A frame round the door, and the dark gap it closes into.)
  const gap = own(new THREE.MeshBasicMaterial({ color: '#2c1d11' }));
  add(new THREE.PlaneGeometry(dw + 0.008, dh + 0.008).translate(dx, dy, out + 0.0012), gap);
  const frameM = own(roomMaterial('birch', 'wood', { color: '#f2ece2', shades: 0 }));
  const bar = (w, h, x, y) => add(new RoundedBoxGeometry(w, h, 0.012, 2, 0.003).translate(x, y, out + 0.004), frameM, 'wood');
  bar(dw + 0.072, 0.03, dx, DOOR.high + 0.02);
  bar(dw + 0.072, 0.03, dx, DOOR.low - 0.02);
  bar(0.03, dh + 0.04, DOOR.left - 0.02, dy);
  bar(0.03, dh + 0.04, DOOR.right + 0.02, dy);
  add(new RoundedBoxGeometry(dw, dh, 0.01, 2, 0.002).translate(dx, dy, out + 0.003), own(roomMaterial('birch', 'wood', { color: '#fff8ee', shades: 0 })), 'wood');
  const face = out + 0.0085;
  const steel = own(thingMaterial('coat', { color: '#b9babc', rough: 0.5, metal: 1, deep: 0.3 }));
  const blackish = own(thingMaterial('coat', { color: '#131315', rough: 0.7 }));
  const handle = new RoundedBoxGeometry(0.024, 0.12, 0.012, 3, 0.005).translate(DOOR.left + 0.045, dy - 0.02, face + 0.005);
  add(handle, steel, null, { casts: true });
  add(new RoundedBoxGeometry(0.012, 0.07, 0.006, 2, 0.002).translate(DOOR.left + 0.045, dy - 0.012, face + 0.0105), blackish);
  const stuck = (texture, w, h, x, y, z = face + 0.0012, rough = 0.5) => {
    const m = own(roomMaterial('none', 'wood', { map: texture, rough, shades: 0 }));
    made.push(texture);
    return add(new THREE.PlaneGeometry(w, h).translate(x, y, z), m, 'wood');
  };
  stuck(drawing(256, 320, sign), 0.15, 0.1875, DOOR.left + 0.24, dy - 0.07);
  stuck(drawing(160, 224, meter), 0.1, 0.14, DOOR.right - 0.15, DOOR.high - 0.19);
  stuck(
    drawing(320, 72, (g, w, h) => {
      g.fillStyle = '#f5f5f2';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#222';
      g.font = '700 40px Menlo, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('KW-EPS-07', w / 2, h / 2 + 2);
    }),
    0.15,
    0.034,
    DOOR.right - 0.24,
    DOOR.high - 0.045,
  );

  // ------------------------------------------------- the socket, its flex and the duct
  const plug = { x: WOOD.right - 0.16, y: 0.36 };
  const plate = own(roomMaterial('none', 'wood', { color: '#c9b593', rough: 0.45, shades: 0 }));
  add(new RoundedBoxGeometry(0.075, 0.12, 0.01, 3, 0.004).translate(plug.x, plug.y, out + 0.004), plate, 'wood');
  const ivory = own(thingMaterial('coat', { color: '#d9d6cc', rough: 0.8, deep: 0.1 }));
  add(new THREE.CylinderGeometry(0.019, 0.021, 0.03, 20).rotateX(Math.PI / 2).translate(plug.x, plug.y + 0.018, out + 0.02), ivory, null, { casts: true });
  const flex = new THREE.CatmullRomCurve3(
    [
      [plug.x, plug.y + 0.018, out + 0.034],
      [plug.x + 0.012, plug.y - 0.02, out + 0.05],
      [plug.x + 0.014, plug.y - 0.12, out + 0.03],
      [plug.x + 0.03, 0.1, out + 0.026],
      [plug.x + 0.006, 0.022, out + 0.05],
      [plug.x - 0.1, 0.012, out + 0.075],
      [plug.x - 0.22, 0.012, out + 0.08],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const cable = own(thingMaterial('coat', { color: '#17171a', rough: 0.9, deep: 0.2 }));
  add(new THREE.TubeGeometry(flex, 48, 0.0042, 8), cable, null, { casts: true });
  const duct = own(roomMaterial('none', 'floor', { color: '#dcdcd8', rough: 0.45 }));
  // (Along the foot of the walls, to the machine.)
  const run = [[plug.x - 0.2, out + 0.085], [0.2, back + 0.1], [0.16, back + 0.14]];
  for (let i = 1; i < run.length; i++) {
    const [a, b] = [run[i - 1], run[i]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02;
    const g = new RoundedBoxGeometry(long, 0.018, 0.04, 2, 0.006).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, 0.009, (a[1] + b[1]) / 2);
    add(g, duct, 'floor');
  }

  // ------------------------------------------------- the table
  const yellow = own(thingMaterial('coat', { color: '#e6ab13', rough: 0.72, deep: 0.12 }));
  const beech = own(thingMaterial('birch', { color: '#a59a8c', rough: 1, deep: 0.6 }));
  const top = new THREE.LatheGeometry([[0, -0.026], [0.27, -0.026], [0.292, -0.02], [0.3, -0.011], [0.299, -0.004], [0.293, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 64);
  add(top.translate(TABLE.x, TABLE.high, TABLE.z), yellow, null, { casts: true });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const leg = new THREE.CylinderGeometry(0.0165, 0.0115, TABLE.high - 0.02, 14).translate(0, (TABLE.high - 0.02) / 2, 0);
    leg.applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), 0.17)).translate(TABLE.x + Math.cos(a) * 0.255, 0, TABLE.z + Math.sin(a) * 0.255);
    add(leg, beech, null, { casts: true });
  }

  // ------------------------------------------------- the sign
  const stand = new THREE.Group();
  stand.position.set(POSTER.x, 0, POSTER.z);
  stand.rotation.y = POSTER.turn;
  const picture = drawing(620, 1480, poster);
  made.push(picture);
  const print = own(new THREE.MeshStandardMaterial({ map: picture, roughness: 0.42, metalness: 0 }));
  const sheet = new THREE.PlaneGeometry(POSTER.wide, POSTER.high - 0.1, 12, 1);
  // (A sheet of vinyl, pulled tight, bowing a little.)
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.012 * Math.cos((p.getX(i) / POSTER.wide) * Math.PI));
  sheet.computeVertexNormals();
  const vinyl = new THREE.Mesh(sheet.translate(0, POSTER.high / 2 + 0.05, 0), print);
  const foot = new THREE.Mesh(new RoundedBoxGeometry(POSTER.wide + 0.05, 0.075, 0.13, 3, 0.016).translate(0, 0.04, -0.02), steel);
  const rail = new THREE.Mesh(new RoundedBoxGeometry(POSTER.wide + 0.01, 0.022, 0.02, 2, 0.006).translate(0, POSTER.high + 0.005, 0), steel);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, POSTER.high, 10).translate(0, POSTER.high / 2, -0.03), steel);
  for (const o of [vinyl, foot, rail, pole]) {
    o.castShadow = o.receiveShadow = true;
    stand.add(o);
  }
  group.add(stand);

  return {
    group,
    lamps,
    // How bright the lamps themselves are: as they light what shines
    // (exposure), or as a camera looking at them has them (none), which is
    // white, but not so bright that they glow (stage.js passes): that lies
    // over all of the picture like a haze.
    shine(exposure = 0) {
      for (const m of lamps) m.color.setRGB(1, 0.985, 0.95).multiplyScalar(exposure ? m.userData.lum * exposure : 1.55);
    },
    dispose() {
      group.traverse((o) => o.geometry?.dispose());
      for (const m of made) m.dispose();
    },
  };
}
