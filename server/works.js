// What the AI friend built on each island (buddy.js), kept so that it can
// go back to a build, as a person does, to change it where it stands or take
// it down: its blueprint (design.js), or the ready-made build it was
// (builds.js), and the spot it stands on. Its blocks are worked out again
// from those; only the ones still as it put them are its to change.
//
// Saved in the keeper's data folder (ai-friend-builds.json) by island code:
// the last few builds on each island, on the islands it built on lately.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const WORKS_FILE = 'ai-friend-builds.json';
const PER_ISLAND = 4;
const ISLANDS = 100;
const SAVE_MS = 2000;

// A build as kept: { id, title, name, what, icon, at, forName, site,
// design: its blueprint and shift (design.js) or ready: { key, color, big,
// seed } (builds.js) }.
const tidy = (w) =>
  w && typeof w.id === 'string' && typeof w.title === 'string' && w.site && Number.isFinite(w.site.x) && Number.isFinite(w.site.z) && (w.design?.blueprint || w.ready?.key)
    ? {
        id: w.id,
        title: w.title,
        name: typeof w.name === 'string' ? w.name : '',
        what: typeof w.what === 'string' ? w.what : '',
        icon: typeof w.icon === 'string' ? w.icon : '🧱',
        at: Number.isFinite(w.at) ? w.at : 0,
        forName: typeof w.forName === 'string' ? w.forName : '',
        site: w.site,
        ...(w.design?.blueprint ? { design: { blueprint: w.design.blueprint, shift: Array.isArray(w.design.shift) ? w.design.shift : null } } : { ready: w.ready }),
      }
    : null;

export class Works {
  constructor({ file = null, log = () => {} } = {}) {
    this.file = file;
    this.log = log;
    // island code → its builds, oldest first; the islands built on last, last.
    this.islands = new Map();
    this.timer = null;
    this.saving = Promise.resolve();
  }

  async load() {
    if (!this.file) return this;
    try {
      const kept = JSON.parse(await readFile(this.file, 'utf8'));
      for (const [code, list] of Object.entries(kept?.islands ?? {})) {
        const works = Array.isArray(list) ? list.map(tidy).filter(Boolean).slice(-PER_ISLAND) : [];
        if (works.length) this.islands.set(code, works);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') this.log(`AI friend: what it built, in ${this.file}, could not be read (${error.message}).`);
    }
    return this;
  }

  // Its builds on an island, oldest first.
  on(code) {
    return this.islands.get(String(code)) ?? [];
  }

  // A build kept, or kept as it is now (the same id).
  keep(code, work) {
    const w = tidy(work);
    if (!w) return;
    const key = String(code);
    const list = this.on(key).filter((x) => x.id !== w.id);
    list.push(w);
    this.islands.delete(key);
    this.islands.set(key, list.slice(-PER_ISLAND));
    while (this.islands.size > ISLANDS) this.islands.delete(this.islands.keys().next().value);
    this.changed();
  }

  // A build taken down.
  drop(code, id) {
    const key = String(code);
    const list = this.on(key).filter((x) => x.id !== id);
    if (list.length) this.islands.set(key, list);
    else this.islands.delete(key);
    this.changed();
  }

  // Everything on an island moved dx east and dz south (its world grew).
  shift(code, dx, dz) {
    const list = this.on(code);
    if (!list.length) return;
    for (const w of list) w.site = { ...w.site, x: w.site.x + dx, z: w.site.z + dz };
    this.changed();
  }

  changed() {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => this.save(), SAVE_MS);
    this.timer.unref?.();
  }

  // Saved now, one save after another; a failed save is only logged.
  save() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.file) return this.saving;
    const text = `${JSON.stringify({ islands: Object.fromEntries(this.islands) })}\n`;
    const file = this.file;
    this.saving = this.saving.then(async () => {
      try {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, text);
        await rename(`${file}.tmp`, file);
      } catch (error) {
        this.log(`AI friend: what it built could not be saved (${error.message}).`);
      }
    });
    return this.saving;
  }
}
