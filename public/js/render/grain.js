// How finely shapes are made just now. In the world, as fine as they are to be
// seen from up close; for a picture a hundred dots across (Renderer.portrait)
// several times coarser, and as much quicker to make: a window full of people
// to pick from opens without the game standing still.
let grain = 1;
export const grainNow = () => grain;

// What make() makes, with its shapes `k` times as coarse.
export function coarsely(k, make) {
  const was = grain;
  grain = k;
  try {
    return make();
  } finally {
    grain = was;
  }
}

// Things made, by key, each grain's apart: a coarse one is never handed out
// for a fine one.
export class Store {
  #by = new Map();

  get #made() {
    let m = this.#by.get(grain);
    if (!m) this.#by.set(grain, (m = new Map()));
    return m;
  }

  has(key) {
    return this.#made.has(key);
  }

  get(key) {
    return this.#made.get(key);
  }

  set(key, value) {
    this.#made.set(key, value);
    return this;
  }
}
