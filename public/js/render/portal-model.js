// The portal to Adventure Isle's next stage (portal-view.js): a glowing ring
// standing on the ground, a whirl of light turning in it, and over it a round
// sign with the picture of the chapter it leads to.
//
// Laid out with its foot at the origin, its front facing +z. Everything in it
// is a plain glow (MeshBasicMaterial) with a picture painted here, no GLSL of
// its own, so it looks the same wherever the isle's story goes: on blocks, in
// the Land of Nod, on a page of the Storybook, on a concert stage, and in the
// Lost Kingdom, which another renderer draws (vista/compat.js).
import * as THREE from '../../vendor/three.module.js';

// How big it is: its ring's radius, and how high its middle and its sign are.
export const PORTAL = { r: 1.05, mid: 1.2, sign: 2.85 };

const shared = {};

function canvasTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Arms of light winding out from the middle, soft at the edge.
function whirl(ctx, size) {
  const m = size / 2;
  const back = ctx.createRadialGradient(m, m, 0, m, m, m);
  back.addColorStop(0, 'rgba(225, 240, 255, 0.95)');
  back.addColorStop(0.3, 'rgba(120, 170, 255, 0.85)');
  back.addColorStop(0.75, 'rgba(110, 70, 220, 0.8)');
  back.addColorStop(1, 'rgba(70, 40, 170, 0.75)');
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.arc(m, m, m, 0, Math.PI * 2);
  ctx.fill();
  arms(ctx, size, 5, 'rgba(190, 235, 255, 0.55)');
}

function arms(ctx, size, n, color) {
  const m = size / 2;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < 40; i++) {
      const at = (j) => {
        const t = j / 40;
        const a = (k / n) * Math.PI * 2 + t * 4.2;
        return [m + Math.cos(a) * t * m * 0.94, m + Math.sin(a) * t * m * 0.94];
      };
      ctx.lineWidth = size * 0.045 * Math.sin((Math.PI * (i + 1)) / 42) + 1;
      ctx.beginPath();
      ctx.moveTo(...at(i));
      ctx.lineTo(...at(i + 1));
      ctx.stroke();
    }
  }
}

function parts() {
  if (shared.ring) return shared;
  shared.ring = new THREE.TorusGeometry(PORTAL.r, 0.12, 12, 48);
  // (Its colours go round it: cyan, violet, pink and back.)
  const p = shared.ring.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const stops = ['#4fc8f5', '#8b6cf0', '#f07ac8', '#8b6cf0'].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = ((Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2) + 1) % 1) * stops.length;
    const k = Math.floor(t) % stops.length;
    c.copy(stops[k]).lerp(stops[(k + 1) % stops.length], t - Math.floor(t));
    c.toArray(colors, i * 3);
  }
  shared.ring.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shared.disc = new THREE.CircleGeometry(PORTAL.r, 40);
  shared.sign = new THREE.PlaneGeometry(0.8, 0.8);
  shared.whirl = canvasTexture(256, whirl);
  shared.arms = canvasTexture(256, (ctx, size) => arms(ctx, size, 3, 'rgba(255, 255, 255, 0.6)'));
  return shared;
}

// icon: the chapter's emoji, on its sign.
export function portalModel(icon) {
  const s = parts();
  const group = new THREE.Group();
  group.name = 'portal';
  const glow = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
  const ring = new THREE.Mesh(s.ring, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const back = new THREE.Mesh(s.disc, glow({ map: s.whirl }));
  const front = new THREE.Mesh(s.disc, glow({ map: s.arms }));
  front.position.z = 0.04;
  front.renderOrder = 1;
  const signMap = canvasTexture(128, (ctx, size) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#8b6cf0';
    ctx.lineWidth = size * 0.07;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = `${Math.round(size * 0.5)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#333333';
    ctx.fillText(icon, size / 2, size * 0.54);
  });
  const sign = new THREE.Mesh(s.sign, glow({ map: signMap }));
  for (const m of [ring, back, front]) m.position.y = PORTAL.mid;
  group.add(ring, back, front, sign);
  return {
    group,
    // t: seconds, for its turning; open: 0 (shut) to 1, as it springs open.
    update(t, open = 1) {
      back.rotation.z = t * 1.3;
      front.rotation.z = t * 2.4;
      ring.rotation.z = -t * 0.5;
      sign.position.y = PORTAL.sign + Math.sin(t * 2) * 0.06;
      // (Out of a dot on the ground.)
      group.scale.setScalar(Math.max(0.001, open));
    },
    dispose() {
      for (const m of [ring, back, front, sign]) m.material.dispose();
      signMap.dispose();
    },
  };
}
