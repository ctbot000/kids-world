// The prizes of Adventure Isle as they are shown over the whole screen (prize-
// shows.js, on the soul weapons' stage): the ticket to an episode — a card with a
// notch either side of its stub, printed on both faces, foil that shimmers as it
// turns and a glint running across it; a golden key with a crown in its bow; and
// the trophy a stage won holds up, on its plinth.
//
// The key and the trophy are made as the soul weapons are (soul-models.js): pieces
// of a few finishes, each point its own colour, in whoever's materials — on the
// stage, ones that melt in out of the light. The ticket's faces are pictures,
// drawn on a canvas.
import * as THREE from '../../vendor/three.module.js';
import { at, ball, cut, fade, gem, hoop, lathe, piecesModel, rod, starPts } from './soul-models.js';

const GOLD = '#ffcf4a';
const DEEP = '#d99a1c';
const PALE = '#fff1b8';
const PURPLE = '#b066ff';

// ---------------------------------------------------------------- a golden key

// Its bow up, its bit down the bottom, its middle near the origin: about 1.9 long.
function keyPieces() {
  const crown = [[-0.17, -0.1], [0.17, -0.1], [0.2, 0.13], [0.1, 0.02], [0, 0.17], [-0.1, 0.02], [-0.2, 0.13]];
  const bit = [[0.03, -0.6], [0.36, -0.6], [0.36, -0.67], [0.27, -0.67], [0.27, -0.73], [0.36, -0.73], [0.36, -0.88], [0.03, -0.88]];
  return [
    // The bow: a fat ring, beaded both faces, a crown standing in it.
    ['metal', hoop(0.31, 0.062, 44, 14), GOLD, at(0, 0.64, 0)],
    ['metal', hoop(0.31, 0.02, 44, 8), PALE, at(0, 0.64, 0.052)],
    ['metal', hoop(0.31, 0.02, 44, 8), PALE, at(0, 0.64, -0.052)],
    ['metal', cut(crown, 0.07, 0.02), GOLD, at(0, 0.6, 0)],
    ['gem', gem(0.045, 1), PURPLE, at(0, 0.62, 0.05, [1, 1, 0.8])],
    ['gem', gem(0.03, 1), '#ff4d6a', at(-0.2, 0.73, 0.02)],
    ['gem', gem(0.03, 1), '#5aa8ff', at(0, 0.77, 0.02)],
    ['gem', gem(0.03, 1), '#3fe28a', at(0.2, 0.73, 0.02)],
    // Where the bow meets the shaft: a collar, a gem set in its front.
    ['metal', rod(0.07, 0.11, 0.1, 24), DEEP, at(0, 0.29, 0)],
    ['metal', hoop(0.095, 0.022, 28, 8), PALE, at(0, 0.235, 0, 1, Math.PI / 2)],
    ['gem', gem(0.05, 1), PURPLE, at(0, 0.29, 0.1, [1, 1, 0.7])],
    // The shaft, rings along it, and its round end.
    ['metal', rod(0.052, 0.052, 1.12, 20), fade('y', -0.9, 0.2, DEEP, GOLD), at(0, -0.33, 0)],
    ['metal', hoop(0.065, 0.02, 24, 8), PALE, at(0, -0.05, 0, 1, Math.PI / 2)],
    ['metal', hoop(0.065, 0.02, 24, 8), PALE, at(0, -0.5, 0, 1, Math.PI / 2)],
    ['metal', ball(0.075, 18, 12), GOLD, at(0, -0.9, 0)],
    // The bit, its teeth to one side.
    ['metal', cut(bit, 0.05, 0.014), GOLD, at(0, 0, 0)],
  ];
}

export function goldKeyModel(kit) {
  return piecesModel('prize golden key', keyPieces, kit);
}

// ---------------------------------------------------------------- the trophy

// A gold cup with two handles and a glowing star, on a stem and a navy plinth:
// about 2.2 tall, its foot at y -1.07.
function trophyPieces() {
  // Up its outside, over the lip and back down the inside.
  const cup = lathe(
    [[0.001, 0], [0.1, 0.01], [0.22, 0.08], [0.36, 0.25], [0.46, 0.48], [0.52, 0.72], [0.55, 0.92], [0.58, 1], [0.61, 1.03], [0.595, 1.065], [0.555, 1.035], [0.52, 0.92], [0.48, 0.72], [0.42, 0.5], [0.32, 0.3], [0.18, 0.16], [0.001, 0.12]],
    48,
  );
  const foot = lathe([[0.001, -0.56], [0.38, -0.56], [0.4, -0.52], [0.33, -0.47], [0.16, -0.4], [0.1, -0.31], [0.001, -0.3]], 40);
  const arc = Math.PI + 0.7;
  return [
    ['metal', cup, fade('y', 0, 1.06, DEEP, GOLD, PALE), at(0, 0.03, 0)],
    ['metal', hoop(0.535, 0.026, 56, 8), PALE, at(0, 0.98, 0, 1, Math.PI / 2)],
    ['metal', hoop(0.39, 0.022, 48, 8), PALE, at(0, 0.36, 0, 1, Math.PI / 2)],
    ['metal', hoop(0.2, 0.048, 30, 10, arc), GOLD, at(0.56, 0.68, 0, 1, 0, 0, -(Math.PI / 2 + 0.35))],
    ['metal', hoop(0.2, 0.048, 30, 10, arc), GOLD, at(-0.56, 0.68, 0, 1, 0, 0, Math.PI / 2 - 0.35)],
    ['glow', cut(starPts(5, 0.17, 0.075), 0.05, 0.014), '#fff3b0', at(0, 0.62, 0.5, 1, 0.24)],
    // The stem, a knot half way down it, and the foot.
    ['metal', rod(0.075, 0.1, 0.34, 24), GOLD, at(0, -0.14, 0)],
    ['metal', ball(0.12, 24, 14), GOLD, at(0, -0.15, 0, [1, 0.55, 1])],
    ['metal', foot, fade('y', -0.56, -0.3, DEEP, GOLD), at(0, 0, 0)],
    // The plinth, gold along its edges, a plate on its front.
    ['gloss', new THREE.BoxGeometry(1, 0.44, 0.72), '#27306b', at(0, -0.79, 0)],
    ['metal', new THREE.BoxGeometry(1.05, 0.05, 0.77), GOLD, at(0, -0.575, 0)],
    ['metal', new THREE.BoxGeometry(1.05, 0.05, 0.77), GOLD, at(0, -1.02, 0)],
    ['metal', new THREE.BoxGeometry(0.52, 0.17, 0.03), PALE, at(0, -0.79, 0.36)],
    ['glow', cut(starPts(5, 0.05, 0.022), 0.02, 0.004), '#ffe27a', at(0, -0.79, 0.385)],
  ];
}

export function trophyModel(kit) {
  return piecesModel('prize trophy', trophyPieces, kit);
}

// ---------------------------------------------------------------- the ticket

const TW = 2.3;
const TH = 1.04;
// How wide its stub is, and the notches either side of where it tears off.
const STUB = 0.64;
const NOTCH = 0.1;
const CORNER = 0.08;
const THICK = 0.022;

function ticketShape() {
  const s = new THREE.Shape();
  const [x0, x1, y0, y1] = [-TW / 2, TW / 2, -TH / 2, TH / 2];
  const sx = x1 - STUB;
  s.moveTo(x0 + CORNER, y0);
  s.lineTo(sx - NOTCH, y0);
  s.absarc(sx, y0, NOTCH, Math.PI, 0, true);
  s.lineTo(x1 - CORNER, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + CORNER);
  s.lineTo(x1, y1 - CORNER);
  s.quadraticCurveTo(x1, y1, x1 - CORNER, y1);
  s.lineTo(sx + NOTCH, y1);
  s.absarc(sx, y1, NOTCH, 0, Math.PI, true);
  s.lineTo(x0 + CORNER, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - CORNER);
  s.lineTo(x0, y0 + CORNER);
  s.quadraticCurveTo(x0, y0, x0 + CORNER, y0);
  return s;
}

// A face of it: the picture over all of it, seen from the front (or, turned, from behind).
function faceShape(behind) {
  const g = new THREE.ShapeGeometry(ticketShape(), 14);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + TW / 2) / TW;
    uv.setXY(i, behind ? 1 - u : u, (p.getY(i) + TH / 2) / TH);
  }
  return g;
}

const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

// Words as wide as they may be, smaller if they would be wider.
function fit(ctx, text, x, y, size, weight, wide, family = 'Fredoka, sans-serif') {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (s > 12 && ctx.measureText(text).width > wide) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  ctx.fillText(text, x, y);
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The front: the episode's picture in a medallion, what the ticket is and where it
// lets you in, a line of holes where the stub tears off, and the stub: ADMIT ONE.
function drawFront(ctx, W, H, look) {
  const stubX = W * (1 - STUB / TW);
  const ink = '#3a2410';
  const deep = mix(look.color, '#000000', 0.45);
  let g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(0.55, mix('#fff3d6', look.color, 0.16));
  g.addColorStop(1, mix('#ffe9b8', look.glow, 0.3));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Fine wavy lines across it, as on a banknote.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = look.color;
  ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) {
    ctx.beginPath();
    for (let x = 0; x <= stubX; x += 8) {
      const y = H * (0.08 + k * 0.066) + Math.sin(x / 46 + k * 0.7) * 10 + Math.sin(x / 13 + k) * 2.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Rays out of the medallion.
  const mx = H * 0.5;
  const my = H * 0.5;
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = look.color;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.arc(mx, my, H * 1.1, a, a + Math.PI / 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The stub, a shade darker.
  ctx.fillStyle = mix(look.color, '#fff6df', 0.72);
  ctx.fillRect(stubX, 0, W - stubX, H);
  // Its border: gold, and a thin line inside it.
  ctx.strokeStyle = '#d79a1e';
  ctx.lineWidth = 14;
  rounded(ctx, 7, 7, W - 14, H - 14, 34);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e9b84a';
  rounded(ctx, 30, 30, W - 60, H - 60, 22);
  ctx.stroke();
  // The medallion.
  const r = H * 0.33;
  g = ctx.createRadialGradient(mx - r * 0.3, my - r * 0.35, r * 0.1, mx, my, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, mix(look.color, '#ffffff', 0.45));
  g.addColorStop(1, look.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#e3a72a';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(mx, my, r - 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(r * 1.12)}px ${EMOJI}`;
  ctx.fillText(look.epIcon, mx, my + r * 0.06);
  // What it is, and where it lets you in.
  const tx = H * 0.92;
  const wide = stubX - tx - 46;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = mix('#a06c10', look.color, 0.25);
  ctx.save();
  ctx.font = '700 38px Fredoka, sans-serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';
  ctx.fillText('ADVENTURE ISLE', tx, H * 0.25);
  ctx.restore();
  ctx.fillStyle = ink;
  fit(ctx, look.name, tx, H * 0.47, 108, 700, wide);
  ctx.fillStyle = deep;
  fit(ctx, `Episode ${look.n}`, tx, H * 0.62, 50, 700, wide);
  ctx.fillStyle = mix(ink, look.color, 0.2);
  fit(ctx, look.title, tx, H * 0.73, 42, 500, wide);
  ctx.fillStyle = '#e3a72a';
  ctx.font = '700 34px Fredoka, sans-serif';
  ctx.fillText('★  ★  ★', tx, H * 0.86);
  // The holes it tears along.
  ctx.fillStyle = mix(look.color, '#5a3b10', 0.55);
  for (let y = H * 0.14; y <= H * 0.86; y += 26) {
    ctx.beginPath();
    ctx.arc(stubX, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The stub.
  const sx = (stubX + W) / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // (A ticket's own picture is a ticket: a star on its stub, then.)
  if (look.icon === '🎫') {
    ctx.fillStyle = '#e3a72a';
    ctx.font = `700 ${Math.round(H * 0.3)}px Fredoka, sans-serif`;
    ctx.fillText('★', sx, H * 0.34);
  } else {
    ctx.font = `${Math.round(H * 0.25)}px ${EMOJI}`;
    ctx.fillText(look.icon, sx, H * 0.33);
  }
  ctx.fillStyle = deep;
  ctx.save();
  ctx.font = '700 46px Fredoka, sans-serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.fillText('ADMIT', sx + 3, H * 0.63);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.font = '700 86px Fredoka, sans-serif';
  ctx.fillText('ONE', sx, H * 0.79);
}

// The back: the episode's colours, its picture all over, and the ticket's own in
// the middle.
function drawBack(ctx, W, H, look) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, mix(look.color, '#ffffff', 0.1));
  g.addColorStop(1, mix(look.color, '#1a1040', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `64px ${EMOJI}`;
  for (let y = -1; y < 7; y++) for (let x = -1; x < 15; x++) ctx.fillText(look.epIcon, x * 130 + (y % 2) * 65, y * 120 + 40);
  ctx.restore();
  ctx.strokeStyle = '#d79a1e';
  ctx.lineWidth = 14;
  rounded(ctx, 7, 7, W - 14, H - 14, 34);
  ctx.stroke();
  const r = H * 0.27;
  ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.42, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#e3a72a';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.round(r * 1.15)}px ${EMOJI}`;
  ctx.fillText(look.icon === '🎫' ? look.epIcon : look.icon, W / 2, H * 0.43);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.font = '700 52px Fredoka, sans-serif';
  ctx.fillText(`ADVENTURE ISLE · EPISODE ${look.n}`, W / 2, H * 0.84);
}

function picture(draw, look) {
  const W = 1600;
  const H = Math.round((W * TH) / TW);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  draw(canvas.getContext('2d'), W, H, look);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// A streak of light running across the face: uK, from 0 (off its left) to 1 (off
// its right).
const GLINT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const GLINT_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uK;
  uniform vec3 uColor;
  void main() {
    float d = vUv.x + (vUv.y - 0.5) * 0.5 - (uK * 1.9 - 0.45);
    float a = exp(-d * d * 260.0) * 1.5 + exp(-d * d * 22.0) * 0.22;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;

// look: { n (the episode it lets you into), name, icon (the ticket's), title,
// epIcon, color, glow }. { group, glint (its uniforms), dispose() }.
export function ticketModel(kit, look) {
  const group = new THREE.Group();
  group.name = 'prize ticket';
  const body = piecesModel(
    'prize ticket edge',
    () => {
      const g = new THREE.ExtrudeGeometry(ticketShape(), { depth: THICK, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 12 });
      g.translate(0, 0, -THICK / 2);
      return [['metal', g, '#f0b64a']];
    },
    kit,
  );
  group.add(body);
  const front = picture(drawFront, look);
  const back = picture(drawBack, look);
  // (Flat, it would mirror the stage's bright room all over at once whenever it
  // turned to it, and be nothing but glow: nearly matte, lit partly by itself, a
  // little foil shimmer as it turns, and the glint.)
  const face = (map) => new THREE.MeshPhysicalMaterial({ map, color: new THREE.Color(0.8, 0.8, 0.8), emissiveMap: map, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.16, roughness: 0.6, metalness: 0, specularIntensity: 0.25, iridescence: 0.4, iridescenceIOR: 1.5, iridescenceThicknessRange: [240, 640], envMapIntensity: 0.3 });
  const fronts = faceShape(false);
  const backs = faceShape(true);
  const shown = new THREE.Mesh(fronts, face(front));
  shown.position.z = THICK / 2 + 0.008;
  const hidden = new THREE.Mesh(backs, face(back));
  hidden.position.z = -(THICK / 2 + 0.008);
  hidden.scale.z = -1;
  const glint = { uK: { value: -1 }, uColor: { value: new THREE.Color('#fff8e6') } };
  const glintMat = new THREE.ShaderMaterial({ uniforms: glint, vertexShader: GLINT_VERT, fragmentShader: GLINT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const shine = new THREE.Mesh(fronts, glintMat);
  shine.position.z = THICK / 2 + 0.012;
  shine.renderOrder = 4;
  group.add(shown, hidden, shine);
  return {
    group,
    glint,
    size: { w: TW, h: TH },
    dispose() {
      for (const t of [front, back]) t.dispose();
      for (const m of [shown.material, hidden.material, glintMat]) m.dispose();
      for (const g of [fronts, backs]) g.dispose();
    },
  };
}
