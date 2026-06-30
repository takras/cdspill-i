/*
 * I -- core engine: scene manager, input, pixel-art helpers, palette,
 * particles and shared game state (inventory, flags, RNG).
 * Internal resolution is 320x200 -- classic VGA mode 13h, the "only
 * option at the time" per the podcast.
 */
(function (global) {
  const W = 320, H = 200;

  const PAL = {
    black: '#06070a',
    bg0: '#0b0e16',
    bg1: '#141a2a',
    grid: '#1c2740',
    cyan: '#38e8c2',
    cyanDim: '#1c7d6c',
    magenta: '#e23fd1',
    purple: '#6b3fe2',
    blue: '#3f7fe2',
    yellow: '#f2d33c',
    orange: '#f2883c',
    red: '#e2453f',
    green: '#5fe23f',
    greenDim: '#2f7a22',
    white: '#eef3f8',
    grey: '#8a93a8',
    greyDim: '#4a5066',
    sun: '#ffd23f',
    fantasyA: '#2a1a3d',
    fantasyB: '#5a2f6b',
    flesh: '#e8b48a'
  };

  // ---------------------------------------------------------------- RNG ---
  function makeRng(seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------- Input ---
  class Input {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      this.mapOverride = null; // for antigrav remap chaos
      window.addEventListener('keydown', (e) => {
        if (!this.down.has(e.code)) this.pressed.add(e.code);
        this.down.add(e.code);
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => {
        this.down.delete(e.code);
      });
      this.mouse = { x: 0, y: 0, down: false, clicked: false };
    }
    isDown(code) {
      const c = this.mapOverride && this.mapOverride[code] ? this.mapOverride[code] : code;
      return this.down.has(c);
    }
    wasPressed(code) {
      const c = this.mapOverride && this.mapOverride[code] ? this.mapOverride[code] : code;
      return this.pressed.has(c);
    }
    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = false;
    }
  }

  // ------------------------------------------------------------- State ---
  const State = {
    inventory: [], // max 2 items carried between worlds
    maxInventory: 2,
    flags: {},
    rng: makeRng(Date.now() & 0xffffffff),
    path: null, // 'cyber' | 'fantasy' chosen at title
    deathTimer: null, // {t, max} active countdown, can be transferred to a foe
    visited: new Set(),
    addItem(item) {
      if (this.inventory.find((i) => i.id === item.id)) return true;
      if (this.inventory.length >= this.maxInventory) return false;
      this.inventory.push(item);
      I_AUDIO.sfx('pickup');
      return true;
    },
    hasItem(id) { return !!this.inventory.find((i) => i.id === id); },
    dropItem(id) {
      this.inventory = this.inventory.filter((i) => i.id !== id);
    }
  };

  // -------------------------------------------------------- Particles ---
  class Particles {
    constructor() { this.list = []; }
    burst(x, y, color, count, opts) {
      opts = opts || {};
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (opts.speed || 60) * (0.4 + Math.random() * 0.8);
        this.list.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: opts.life || 0.5,
          maxLife: opts.life || 0.5,
          color,
          size: opts.size || 2
        });
      }
    }
    update(dt) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += (p.gravity || 0) * dt;
        p.life -= dt;
        if (p.life <= 0) this.list.splice(i, 1);
      }
    }
    draw(g) {
      for (const p of this.list) {
        const a = Math.max(0, p.life / p.maxLife);
        g.ctx.globalAlpha = a;
        g.rect(Math.round(p.x), Math.round(p.y), p.size, p.size, p.color);
      }
      g.ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------- Graphics ---
  class Gfx {
    constructor(ctx) {
      this.ctx = ctx;
      this.ctx.imageSmoothingEnabled = false;
    }
    clear(color) {
      this.ctx.fillStyle = color || PAL.black;
      this.ctx.fillRect(0, 0, W, H);
    }
    rect(x, y, w, h, color) {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    rectLine(x, y, w, h, color, lw) {
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = lw || 1;
      this.ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
    }
    circle(x, y, r, color) {
      this.ctx.fillStyle = color;
      this.ctx.beginPath();
      this.ctx.arc(x, y, r, 0, Math.PI * 2);
      this.ctx.fill();
    }
    line(x1, y1, x2, y2, color, lw) {
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = lw || 1;
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.ctx.stroke();
    }
    // tiny bitmap font, 3x5, drawn as rectangles -- legible at native res
    text(str, x, y, color, scale, spacing) {
      scale = scale || 1;
      spacing = spacing == null ? 1 : spacing;
      let cx = x;
      for (const ch of String(str).toUpperCase()) {
        this.glyph(ch, cx, y, color, scale);
        cx += (4 * scale) + spacing;
      }
      return cx;
    }
    textWidth(str, scale, spacing) {
      scale = scale || 1; spacing = spacing == null ? 1 : spacing;
      return String(str).length * ((4 * scale) + spacing);
    }
    textCentered(str, cx, y, color, scale, spacing) {
      const w = this.textWidth(str, scale, spacing);
      this.text(str, cx - w / 2, y, color, scale, spacing);
    }
    glyph(ch, x, y, color, scale) {
      const rows = FONT[ch] || FONT['?'];
      this.ctx.fillStyle = color;
      for (let r = 0; r < 5; r++) {
        const bits = rows[r];
        for (let c = 0; c < 3; c++) {
          if (bits & (1 << (2 - c))) {
            this.ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), scale, scale);
          }
        }
      }
    }
  }

  // 3x5 pixel font bitmask rows (top->bottom), bit2=left .. bit0=right
  const FONT = {
    A: [0b010, 0b101, 0b111, 0b101, 0b101], B: [0b110, 0b101, 0b110, 0b101, 0b110],
    C: [0b011, 0b100, 0b100, 0b100, 0b011], D: [0b110, 0b101, 0b101, 0b101, 0b110],
    E: [0b111, 0b100, 0b110, 0b100, 0b111], F: [0b111, 0b100, 0b110, 0b100, 0b100],
    G: [0b011, 0b100, 0b101, 0b101, 0b011], H: [0b101, 0b101, 0b111, 0b101, 0b101],
    I: [0b111, 0b010, 0b010, 0b010, 0b111], J: [0b001, 0b001, 0b001, 0b101, 0b010],
    K: [0b101, 0b101, 0b110, 0b101, 0b101], L: [0b100, 0b100, 0b100, 0b100, 0b111],
    M: [0b101, 0b111, 0b111, 0b101, 0b101], N: [0b101, 0b111, 0b111, 0b111, 0b101],
    O: [0b010, 0b101, 0b101, 0b101, 0b010], P: [0b110, 0b101, 0b110, 0b100, 0b100],
    Q: [0b010, 0b101, 0b101, 0b111, 0b011], R: [0b110, 0b101, 0b110, 0b101, 0b101],
    S: [0b011, 0b100, 0b010, 0b001, 0b110], T: [0b111, 0b010, 0b010, 0b010, 0b010],
    U: [0b101, 0b101, 0b101, 0b101, 0b011], V: [0b101, 0b101, 0b101, 0b101, 0b010],
    W: [0b101, 0b101, 0b111, 0b111, 0b101], X: [0b101, 0b101, 0b010, 0b101, 0b101],
    Y: [0b101, 0b101, 0b010, 0b010, 0b010], Z: [0b111, 0b001, 0b010, 0b100, 0b111],
    '0': [0b111, 0b101, 0b101, 0b101, 0b111], '1': [0b010, 0b110, 0b010, 0b010, 0b111],
    '2': [0b110, 0b001, 0b010, 0b100, 0b111], '3': [0b110, 0b001, 0b010, 0b001, 0b110],
    '4': [0b101, 0b101, 0b111, 0b001, 0b001], '5': [0b111, 0b100, 0b110, 0b001, 0b110],
    '6': [0b011, 0b100, 0b110, 0b101, 0b010], '7': [0b111, 0b001, 0b010, 0b010, 0b010],
    '8': [0b010, 0b101, 0b010, 0b101, 0b010], '9': [0b010, 0b101, 0b011, 0b001, 0b110],
    '!': [0b010, 0b010, 0b010, 0b000, 0b010], '?': [0b110, 0b001, 0b010, 0b000, 0b010],
    '.': [0b000, 0b000, 0b000, 0b000, 0b010], ',': [0b000, 0b000, 0b000, 0b010, 0b100],
    ':': [0b000, 0b010, 0b000, 0b010, 0b000], "'": [0b010, 0b010, 0b000, 0b000, 0b000],
    '-': [0b000, 0b000, 0b111, 0b000, 0b000], '+': [0b000, 0b010, 0b111, 0b010, 0b000],
    '/': [0b001, 0b001, 0b010, 0b100, 0b100], '_': [0b000, 0b000, 0b000, 0b000, 0b111],
    '(': [0b010, 0b100, 0b100, 0b100, 0b010], ')': [0b010, 0b001, 0b001, 0b001, 0b010],
    '%': [0b101, 0b001, 0b010, 0b100, 0b101], '#': [0b101, 0b111, 0b101, 0b111, 0b101],
    ' ': [0, 0, 0, 0, 0]
  };

  // -------------------------------------------------------- SceneStack ---
  class SceneManager {
    constructor(g, input) {
      this.g = g;
      this.input = input;
      this.scene = null;
      this.fade = 0; // 0 = visible, 1 = fully black
      this.fadeDir = 0;
      this.pendingScene = null;
      this.t = 0;
    }
    goto(scene, opts) {
      // fade out then swap then fade in
      this.pendingScene = { scene, opts };
      this.fadeDir = 1;
    }
    update(dt) {
      this.t += dt;
      if (this.fadeDir !== 0) {
        this.fade += this.fadeDir * dt * 2.2;
        if (this.fade >= 1) {
          this.fade = 1;
          if (this.pendingScene) {
            if (this.scene && this.scene.exit) this.scene.exit();
            this.scene = this.pendingScene.scene;
            this.pendingScene = null;
            if (this.scene.enter) this.scene.enter(this.scene.opts);
          }
          this.fadeDir = -1;
        } else if (this.fade <= 0) {
          this.fade = 0;
          this.fadeDir = 0;
        }
      }
      if (this.scene && this.scene.update) this.scene.update(dt, this.input);
    }
    draw() {
      if (this.scene && this.scene.draw) this.scene.draw(this.g);
      if (this.fade > 0) {
        this.g.ctx.globalAlpha = this.fade;
        this.g.rect(0, 0, W, H, '#000000');
        this.g.ctx.globalAlpha = 1;
      }
    }
  }

  // Items referenced throughout the transcript: the fireball that becomes
  // a plasma ball, the plank you swing at the "bear" (or is it a dragon),
  // the square block (more area than the pyramid -- Ekroll's analytical
  // pick), and the blue/yellow orbs debated during the anti-gravity bit.
  const ITEMS = {
    fireball: { id: 'fireball', name: 'FLAME ORB', world: 'fantasy', color: PAL.orange,
      draw(g, x, y) { g.circle(x, y, 3, PAL.red); g.circle(x, y - 1, 2, PAL.orange); g.circle(x, y - 1, 1, PAL.yellow); } },
    plasma: { id: 'plasma', name: 'PLASMA ORB', world: 'cyber', color: PAL.cyan,
      draw(g, x, y) { g.circle(x, y, 3, PAL.purple); g.circle(x, y, 2, PAL.cyan); g.circle(x, y, 1, PAL.white); } },
    plank: { id: 'plank', name: 'BIG PLANK', world: 'fantasy', color: '#a87a4a',
      draw(g, x, y) { g.rect(x - 4, y - 1, 8, 2, '#a87a4a'); g.rect(x - 4, y - 1, 8, 1, '#c79a63'); } },
    square: { id: 'square', name: 'CUBE', world: 'either', color: PAL.blue,
      draw(g, x, y) { g.rect(x - 3, y - 3, 6, 6, PAL.blue); g.rect(x - 3, y - 3, 6, 2, PAL.white); } },
    pyramid: { id: 'pyramid', name: 'PYRAMID', world: 'either', color: PAL.yellow,
      draw(g, x, y) {
        g.ctx.fillStyle = PAL.yellow;
        g.ctx.beginPath(); g.ctx.moveTo(x, y - 4); g.ctx.lineTo(x + 4, y + 3); g.ctx.lineTo(x - 4, y + 3);
        g.ctx.closePath(); g.ctx.fill();
      } },
    blueOrb: { id: 'blueOrb', name: 'BLUE ORB', world: 'either', color: PAL.blue,
      draw(g, x, y) { g.circle(x, y, 3, PAL.purple); g.circle(x, y, 2, PAL.blue); } },
    timer: { id: 'timer', name: 'DEATH TIMER', world: 'either', color: PAL.red,
      draw(g, x, y) { g.rect(x - 3, y - 3, 6, 6, PAL.red); g.rect(x - 1, y - 1, 2, 2, PAL.white); } }
  };

  global.GAME = {
    W, H, PAL, Gfx, Input, SceneManager, Particles, State, ITEMS,
    particles: new Particles(),
    makeRng,
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    aabb: (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by,
    drawHud(g) {
      g.rect(0, H - 14, W, 14, '#000000');
      g.line(0, H - 14, W, H - 14, PAL.cyanDim, 1);
      g.text('INV', 4, H - 11, PAL.cyanDim, 1, 1);
      for (let i = 0; i < State.maxInventory; i++) {
        const x = 24 + i * 16, y = H - 11;
        g.rectLine(x, y, 10, 10, PAL.greyDim, 1);
        const it = State.inventory[i];
        if (it) it.draw(g, x + 5, y + 5);
      }
      if (State.deathTimer) {
        const pct = GAME.clamp(State.deathTimer.t / State.deathTimer.max, 0, 1);
        g.text('GAS', W - 70, H - 11, PAL.red, 1, 1);
        g.rectLine(W - 46, H - 10, 40, 6, PAL.red, 1);
        g.rect(W - 45, H - 9, 38 * (1 - pct), 4, pct > 0.7 ? PAL.red : PAL.orange);
      }
    }
  };
})(window);
