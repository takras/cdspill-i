/*
 * The shrink room. Mr. Mamen stood here "dagevis" because the game
 * never lets you get small enough for the door -- the actual way out
 * is to blast straight through a wall, at which point the whole
 * picture detonates from grim monochrome into full 256-colour glory.
 */
(function (global) {
  const { PAL, W, H, clamp } = GAME;

  function makeShrinkScene(onDone) {
    let t = 0, _fired = false, px, py, size, sizeDir, pickups, hintT, nearCrack, bursting, burstT;
    const ROOM = { x: 30, y: 36, w: W - 60, h: H - 76 };
    const DOOR = { x: ROOM.x + ROOM.w / 2 - 6, y: ROOM.y - 2, w: 12, h: 6 };
    const CRACK = { x: ROOM.x + ROOM.w - 4, y: ROOM.y + ROOM.h / 2 - 14, w: 8, h: 28 };

    function mkPickups() {
      const list = [];
      for (let i = 0; i < 5; i++) {
        list.push({
          x: ROOM.x + 14 + Math.random() * (ROOM.w - 28),
          y: ROOM.y + 14 + Math.random() * (ROOM.h - 28),
          grow: Math.random() < 0.5, taken: false
        });
      }
      return list;
    }

    return {
      enter() {
        t = 0; size = 6; sizeDir = 0; hintT = 0; nearCrack = false; bursting = false; burstT = 0;
        px = ROOM.x + ROOM.w / 2; py = ROOM.y + ROOM.h - 16;
        pickups = mkPickups();
        I_AUDIO.playSong(SONGS.shrink);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (bursting) {
          burstT += dt;
          if (burstT > 1.4 && !_fired) { _fired = true; onDone(); }
          return;
        }
        let dx = 0, dy = 0;
        if (input.isDown('ArrowLeft') || input.isDown('KeyA')) dx -= 1;
        if (input.isDown('ArrowRight') || input.isDown('KeyD')) dx += 1;
        if (input.isDown('ArrowUp') || input.isDown('KeyW')) dy -= 1;
        if (input.isDown('ArrowDown') || input.isDown('KeyS')) dy += 1;
        const len = Math.hypot(dx, dy) || 1;
        const spd = 50;
        px = clamp(px + (dx / len) * spd * dt, ROOM.x + size, ROOM.x + ROOM.w - size);
        py = clamp(py + (dy / len) * spd * dt, ROOM.y + size, ROOM.y + ROOM.h - size);

        for (const p of pickups) {
          if (p.taken) continue;
          if (Math.hypot(p.x - px, p.y - py) < 8) {
            p.taken = true;
            I_AUDIO.sfx('pickup');
            sizeDir = p.grow ? 1 : -1;
          }
        }
        size = clamp(size + sizeDir * dt * 6, 4, 16);
        sizeDir *= 0.96;

        nearCrack = Math.hypot(px - (CRACK.x), py - (CRACK.y + CRACK.h / 2)) < 22;
        if (nearCrack && (input.wasPressed('KeyE') || input.wasPressed('Space'))) {
          bursting = true; burstT = 0;
          I_AUDIO.sfx('timeblast');
          GAME.particles.burst(CRACK.x, CRACK.y + CRACK.h / 2, PAL.cyan, 30, { speed: 110, life: 0.7 });
        }
        if (t > 5) hintT += dt;
      },
      draw(g) {
        if (bursting) {
          const p = clamp(burstT / 1.4, 0, 1);
          if (p < 0.4) {
            g.clear('#000000');
            g.ctx.globalAlpha = 1 - p / 0.4;
            g.textCentered('?????', W / 2, H / 2, '#ffffff', 2, 2);
            g.ctx.globalAlpha = 1;
          } else {
            const rb = clamp((p - 0.4) / 0.6, 0, 1);
            g.clear('#000000');
            const cols = [PAL.red, PAL.orange, PAL.yellow, PAL.green, PAL.cyan, PAL.blue, PAL.purple, PAL.magenta];
            for (let i = 0; i < 60; i++) {
              const a = (i / 60) * Math.PI * 2 + t * 2;
              const r = rb * 140 * (0.4 + (i % 5) / 5);
              g.rect(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, 4, 4, cols[i % cols.length]);
            }
            g.ctx.globalAlpha = rb;
            g.textCentered('256 COLORS', W / 2, H / 2, '#ffffff', 2, 2);
            g.ctx.globalAlpha = 1;
          }
          return;
        }

        // monochrome room -- deliberately desaturated
        g.clear('#15151a');
        g.rect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, '#2c2c33');
        g.rectLine(ROOM.x, ROOM.y, ROOM.w, ROOM.h, '#6a6a78', 1);
        // locked door, permanently "too big"
        g.rect(DOOR.x, DOOR.y, DOOR.w, DOOR.h, '#3a3a44');
        g.rectLine(DOOR.x, DOOR.y, DOOR.w, DOOR.h, '#888894', 1);
        g.text('TOO BIG', DOOR.x - 12, DOOR.y - 8, '#888894', 1, 0);

        // crack in the wall, lights up once it's discoverable
        const crackLit = hintT > 0;
        g.rect(CRACK.x, CRACK.y, CRACK.w, CRACK.h, crackLit ? '#4a4a30' : '#222226');
        if (crackLit) {
          g.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
          g.rectLine(CRACK.x - 1, CRACK.y - 1, CRACK.w + 2, CRACK.h + 2, PAL.yellow, 1);
          g.ctx.globalAlpha = 1;
        }

        for (const p of pickups) {
          if (p.taken) continue;
          g.circle(p.x, p.y, 4, p.grow ? '#9a9aa6' : '#4a4a54');
          g.text(p.grow ? '+' : '-', p.x - 2, p.y - 2, '#15151a', 1, 0);
        }

        g.rect(px - size / 2, py - size / 2, size, size * 1.3, '#cfcfd6');
        g.rect(px - size / 2, py - size * 0.9, size, size * 0.5, '#9a9aa6');

        GAME.drawHud(g);
        g.text('GROW / SHRINK PICKUPS', 4, 6, '#9a9aa6', 1, 1);
        g.textCentered('THE DOOR WILL NEVER OPEN', W / 2, H - 26, '#888894', 1, 1);

        if (nearCrack && crackLit) {
          g.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 8);
          g.textCentered('PRESS E TO BLAST THROUGH', W / 2, CRACK.y - 12, PAL.yellow, 1, 1);
          g.ctx.globalAlpha = 1;
        } else if (hintT > 2 && hintT < 2.1) {
          // one-time nudge
        } else if (hintT <= 0) {
          g.ctx.globalAlpha = clamp(1 - t / 5, 0, 1);
          g.textCentered('THIS ROOM FEELS WRONG', W / 2, ROOM.y - 16, '#6a6a78', 1, 1);
          g.ctx.globalAlpha = 1;
        }
      }
    };
  }

  global.makeShrinkScene = makeShrinkScene;
})(window);
