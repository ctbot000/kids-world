// Keyboard, mouse and touch. One finger or button does everything a small
// child needs: tap to use the tool, drag to look around; two fingers pinch
// to zoom, and nothing else. On touch screens a thumbstick appears wherever
// the left thumb lands, and there are big buttons for jumping and flying.
// Where there is snow to work (js/snow/play.js), a press on it takes hold of
// it (grab, drag, drop) for as long as it lasts, and looking around is for
// the right button, two fingers, or a press on anything else.

const DRAG_PX = 9;

export class Input {
  constructor(canvas, joystickEl) {
    this.canvas = canvas;
    this.joyEl = joystickEl;
    this.keys = new Set();
    this.move = { x: 0, y: 0 };
    this.jumpHeld = false;
    // How many times jump has gone down: a press too quick for a frame to
    // see it held still counts (a jump rope wants each one).
    this.jumpPresses = 0;
    this.downHeld = false;
    this.bopHeld = false;
    this.pointer = { x: 0, y: 0, inside: false };
    this.press = null;
    this.touches = new Map();
    this.joy = null;
    this.pinch = null;
    this.enabled = false;
    this.handlers = {};
    this.lastTouchAt = -Infinity;

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e, true));
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.pointer.inside = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.enabled) this.emit('zoom', Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * 0.0022));
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
  }

  on(name, fn) {
    this.handlers[name] = fn;
    return this;
  }

  emit(name, ...args) {
    return this.handlers[name]?.(...args);
  }

  releaseAll() {
    for (const code of this.keys) this.emit('keyup', code, null);
    this.keys.clear();
    this.jumpHeld = false;
    this.downHeld = false;
    this.bopHeld = false;
    this.endPress();
    this.touches.clear();
    this.endJoystick();
    this.pinch = null;
  }

  // Touch screens get thumb controls and no hover previews. A device with a
  // mouse counts as touch only once a finger has actually been used.
  get touchMode() {
    if (performance.now() - this.lastTouchAt < 60000) return true;
    return !(window.matchMedia?.('(any-pointer: fine)').matches ?? true);
  }

  noteDevice(type) {
    if (type === 'touch') this.lastTouchAt = performance.now();
    else if (type === 'mouse') this.lastTouchAt = -Infinity;
    document.body.classList.toggle('touch', this.touchMode);
  }

  // ------------------------------------------------ keys

  onKey(e, down) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    if (down) {
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();
      if (!e.repeat) {
        if (code === 'Space') this.jumpPresses++;
        const handled = this.emit('key', code, e);
        if (handled) e.preventDefault();
      }
      this.keys.add(code);
    } else {
      // (Let go: told too, for what is played by holding a key down.)
      if (this.keys.delete(code)) this.emit('keyup', code, e);
    }
  }

  // Movement wish from the keys and the thumbstick: x right, y forward.
  readMove() {
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (this.joy) {
      x += this.joy.x;
      y += this.joy.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.move.x = x;
    this.move.y = y;
    return this.move;
  }

  get jump() {
    return this.jumpHeld || this.keys.has('Space');
  }

  // The bop button (👊 or X) held down: a bare fist held long enough charges
  // up a King Punch (game.js chargeBop).
  get bop() {
    return this.bopHeld || this.keys.has('KeyX');
  }

  get down() {
    return this.downHeld || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyC');
  }

  get run() {
    return this.keys.has('ControlLeft') || this.keys.has('KeyR') || (this.joy ? Math.hypot(this.joy.x, this.joy.y) > 0.95 : false);
  }

  // ------------------------------------------------ pointer

  onDown(e) {
    if (!this.enabled) return;
    this.emit('unlock');
    this.noteDevice(e.pointerType);
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (e.pointerType === 'touch') {
      // A touch on (or near) the thumbstick moves you.
      const base = this.joyEl?.getBoundingClientRect();
      if (!this.joy && base?.width > 0) {
        const cx = base.left + base.width / 2;
        const cy = base.top + base.height / 2;
        if (Math.hypot(e.clientX - cx, e.clientY - cy) < base.width * 0.8) {
          this.startJoystick(e.pointerId, cx, cy);
          this.moveJoystick(e.clientX, e.clientY);
          return;
        }
      }
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size >= 2) {
        // A second finger makes it a pinch, which only zooms: what the first
        // one started is over, holding to keep building included.
        this.endPress();
        this.pinch = { d: this.spread(), at: this.between(), turns: this.emit('grabs') === true };
        return;
      }
    }
    this.pointer = { x, y, inside: true };
    if (e.button === 1) {
      // The middle button picks up the kind of block under the pointer.
      e.preventDefault();
      this.emit('pickBlock', this.ndc(x, y));
      return;
    }
    // (Something there to take hold of: that is all this press is for then.)
    const grabbed = e.button === 0 && this.emit('grab', this.ndc(x, y), e.pointerType) === true;
    this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, grabbed, button: e.button, type: e.pointerType, at: performance.now() };
    if (e.button === 0 && !grabbed) this.emit('hold', true, this.ndc(x, y));
  }

  onMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (this.joy && e.pointerId === this.joy.id) {
      this.moveJoystick(e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === 'touch' && this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.touches.size >= 2) {
        const d = this.spread();
        if (d > 10 && this.pinch.d > 10) this.emit('zoom', this.pinch.d / d);
        this.pinch.d = d;
        const at = this.between();
        if (this.pinch.turns) this.emit('orbit', at.x - this.pinch.at.x, at.y - this.pinch.at.y, 'touch');
        this.pinch.at = at;
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = e.target === this.canvas;
      this.pointer = { x, y, inside };
    }
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    if (p.grabbed) {
      const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
      this.pointer = { x, y, inside: true };
      p.moved ||= Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_PX / 2;
      if (p.moved) this.emit('drag', this.ndc(x, y));
      return;
    }
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_PX) {
      p.moved = true;
      this.emit('hold', false);
    }
    if (p.moved) {
      this.emit('orbit', e.clientX - p.lx, e.clientY - p.ly, p.type);
      p.lx = e.clientX;
      p.ly = e.clientY;
    } else if (e.pointerType !== 'mouse') {
      this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top, inside: true };
    }
  }

  onUp(e, cancelled = false) {
    if (this.joy && e.pointerId === this.joy.id) {
      this.endJoystick();
      return;
    }
    if (e.pointerType === 'touch' && this.touches.delete(e.pointerId) && this.pinch) {
      if (this.touches.size >= 2) Object.assign(this.pinch, { d: this.spread(), at: this.between() });
      else {
        // The finger left down turns the camera from where it is now, and never taps.
        this.pinch = null;
        for (const [id, t] of this.touches) this.press = { id, x: t.x, y: t.y, lx: t.x, ly: t.y, moved: true, button: 0, type: 'touch', at: performance.now() };
      }
      return;
    }
    // The gesture belongs to where it started, not to what is under the release.
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    this.press = null;
    if (p.grabbed) {
      this.emit('drop', cancelled);
      return;
    }
    this.emit('hold', false);
    if (cancelled || p.moved) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = p.x - rect.left;
    const y = p.y - rect.top;
    this.emit('tap', this.ndc(x, y), p.button, p.type);
  }

  // Ends a press without a tap, and tells the game the button is up.
  endPress() {
    if (!this.press) return;
    const { grabbed } = this.press;
    this.press = null;
    if (grabbed) this.emit('drop', true);
    else this.emit('hold', false);
  }

  // How far apart the two fingers of a pinch are.
  spread() {
    const [a, b] = this.touches.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // And the place halfway between them.
  between() {
    const [a, b] = this.touches.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  ndc(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (x / rect.width) * 2 - 1, y: -(y / rect.height) * 2 + 1 };
  }

  hoverNdc() {
    if (!this.pointer.inside || this.touchMode) return null;
    return this.ndc(this.pointer.x, this.pointer.y);
  }

  // ------------------------------------------------ thumbstick

  startJoystick(id, cx, cy) {
    this.joy = { id, cx, cy, x: 0, y: 0 };
    this.joyEl?.classList.add('active');
  }

  moveJoystick(x, y) {
    const j = this.joy;
    const R = 52;
    let dx = x - j.cx;
    let dy = y - j.cy;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    j.x = dx / R;
    j.y = -dy / R;
    if (this.joyEl) this.joyEl.firstElementChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  endJoystick() {
    this.joy = null;
    if (this.joyEl) {
      this.joyEl.classList.remove('active');
      this.joyEl.firstElementChild.style.transform = 'translate(-50%, -50%)';
    }
  }
}
