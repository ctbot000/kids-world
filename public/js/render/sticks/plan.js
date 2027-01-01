// The Catching Sticks machine (shared/sticks.js) and the room it stands in,
// measured out as the real ones are, in metres: what stage.js builds them by,
// and what the light in the room was worked out from (scripts/sticks-light.mjs).
// x runs to the right, y up, z towards whoever looks; the middle of the ring
// on the floor is at 0, 0, 0.

// The flat black ring on the floor, all round the player.
export const RING = { inner: 0.56, outer: 0.72, high: 0.06 };
// The post behind it, and the half circle on top, over the player's head:
// reach is how far round it goes to either side of the post (radians).
export const POST = { wide: 0.2, deep: 0.15, high: 2.16, front: -0.575 };
export const ARC = { inner: 0.615, outer: 0.705, low: 2.2, high: 2.275, reach: 1.58 };
// The sticks: how long, how thick (radius), and where each hangs from.
export const STICK = { long: 0.36, thick: 0.0175 };
const DEGREES = [-84, -66.5, -49, -31.5, -14, 14, 31.5, 49, 66.5, 84];
export const PLACES = DEGREES.map((d) => {
  const a = (d * Math.PI) / 180;
  const r = (ARC.inner + ARC.outer) / 2;
  return { a, x: Math.sin(a) * r, y: ARC.low - 0.01, z: -Math.cos(a) * r };
});
// The basket they come out of, and where up to three friends stand.
export const BASKET_AT = { x: 0.52, z: -1.0, wide: 0.145, high: 0.3 };
export const FRIENDS = [{ x: -0.98, z: -0.5 }, { x: 1.02, z: -0.4 }, { x: -1.1, z: 0.42 }];

// The room, in measures of its own: it is turned a little from the machine
// (turn, about the middle of the ring), as such things are never quite in line.
export const ROOM = { turn: 0.2, left: -2.45, right: 2.15, back: -1.3, front: 3.4, high: 2.95 };
// The cupboard of pale wood in the back wall, and the door in it.
export const WOOD = { left: 0.42, right: 1.56, out: 0.05 };
export const DOOR = { left: 0.53, right: 1.22, low: 0.98, high: 2.28 };
// The round table by the wall, and the poster on its stand.
export const TABLE = { x: 1.72, z: -0.72, wide: 0.3, high: 0.55 };
export const POSTER = { x: -1.72, z: -0.92, wide: 0.62, high: 1.62, turn: 0.28 };
// The lamps in the ceiling: flat panels, each as bright as it says.
export const LAMPS = [
  { x0: 0.85, x1: 1.45, z0: 0.15, z1: 0.75, lum: 1.35 },
  { x0: -1.0, x1: -0.4, z0: -0.75, z1: -0.15, lum: 0.38 },
  { x0: 0.85, x1: 1.45, z0: 2.15, z1: 2.75, lum: 0.3 },
  { x0: -1.0, x1: -0.4, z0: 1.55, z1: 2.15, lum: 0.05 },
];

// The picture of the light (light.webp): which part of it is which surface's,
// in dots, and where on the surface its corners are. u, v: the two measures
// of the room that run along it.
const sheet = (x, y, w, h, u0, u1, v0, v1) => ({ x, y, w, h, u0, u1, v0, v1 });
export const LIGHT = {
  width: 512,
  height: 416,
  // How much light the brightest dot stands for (a lamp's own light is 1).
  most: 0.09,
  floor: sheet(2, 2, 300, 264, ROOM.left, ROOM.right, ROOM.back, 2.7),
  back: sheet(2, 270, 236, 140, ROOM.left, ROOM.right, 0, ROOM.high),
  left: sheet(306, 2, 200, 120, ROOM.back, ROOM.front, 0, ROOM.high),
  right: sheet(306, 126, 200, 120, ROOM.back, ROOM.front, 0, ROOM.high),
  ceiling: sheet(306, 250, 160, 160, ROOM.left, ROOM.right, ROOM.back, ROOM.front),
  wood: sheet(242, 270, 62, 140, WOOD.left, WOOD.right, 0, ROOM.high),
};
