/*
 * Anti-gravity sequence. Ekroll's memory, word for word: you press
 * up and you go down, and eventually some unrelated key like K or L
 * has quietly become left/right. Sigve nearly broke a keyboard over
 * this. The remap here is real -- it is randomised every playthrough.
 */
(function (global) {
  const { PAL, W, H, clamp, lerp } = GAME;

  const KEY_POOL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyK', 'KeyL', 'KeyJ', 'KeyI', 'KeyW', 'KeyS', 'KeyA', 'KeyD'];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function keyLabel(code) {
    if (code.startsWith('Arrow')) return code.replace('Arrow', '').slice(0, 1);
    if (code.startsWith('Key')) return code.slice(3);
    return code;
  }

  function makeAntigravScene(onDone) {
    let t = 0, _fired = false, debris = [], spawnT = 0, mapping, confuseT, px, py, vx, vy, struggleT, gotOrb;
    const DUR = 18;

    return {
      enter() {
        t = 0; debris = []; spawnT = 0; struggleT = 0; gotOrb = false;
        const picks = shuffle(KEY_POOL).slice(0, 4);
        mapping = { up: picks[0], down: picks[1], left: picks[2], right: picks[3] };
        px = W / 2; py = H / 2; vx = 0; vy = 0;
        I_AUDIO.playSong(SONGS.antigrav);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        let ax = 0, ay = 0;
        if (input.isDown(mapping.up)) ay -= 1;
        if (input.isDown(mapping.down)) ay += 1;
        if (input.isDown(mapping.left)) ax -= 1;
        if (input.isDown(mapping.right)) ax += 1;
        if (ax === 0 && ay === 0) struggleT += dt; else struggleT = Math.max(0, struggleT - dt * 0.5);

        vx = clamp(vx + ax * 90 * dt, -70, 70);
        vy = clamp(vy + ay * 90 * dt, -70, 70);
        vx *= 0.94; vy *= 0.94;
        px = clamp(px + vx * dt, 14, W - 14);
        py = clamp(py + vy * dt, 20, H - 24);

        spawnT -= dt;
        if (spawnT <= 0 && t < DUR - 2) {
          spawnT = lerp(0.55, 0.3, clamp(t / DUR, 0, 1));
          const fromLeft = Math.random() < 0.5;
          debris.push({
            x: fromLeft ? -10 : W + 10,
            y: 24 + Math.random() * (H - 60),
            vx: (fromLeft ? 1 : -1) * (30 + Math.random() * 40),
            r: 4 + Math.random() * 5,
            isOrb: !gotOrb && Math.random() < 0.12
          });
        }
        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.x += d.vx * dt;
          const dist = Math.hypot(d.x - px, d.y - py);
          if (dist < d.r + 5) {
            if (d.isOrb) {
              gotOrb = true;
              GAME.State.addItem(GAME.ITEMS.blueOrb);
            } else {
              I_AUDIO.sfx('hurt');
              vx += (px - d.x) * 2; vy += (py - d.y) * 2;
            }
            debris.splice(i, 1);
            continue;
          }
          if (d.x < -20 || d.x > W + 20) debris.splice(i, 1);
        }

        if (t > DUR && !_fired) { _fired = true; onDone(); }
      },
      draw(g) {
        g.clear('#0a0d1c');
        for (let i = 0; i < 30; i++) {
          g.rect((i * 71 + t * 10) % W, (i * 37) % H, 1, 1, PAL.greyDim);
        }
        for (const d of debris) {
          if (d.isOrb) GAME.ITEMS.blueOrb.draw(g, d.x, d.y);
          else { g.circle(d.x, d.y, d.r, PAL.orange); g.circle(d.x, d.y, d.r - 2, PAL.red); }
        }
        // player, rotated to sell "no gravity, no orientation"
        g.ctx.save();
        g.ctx.translate(px, py);
        g.ctx.rotate(Math.sin(t * 1.3) * 0.3 + Math.atan2(vy, vx === 0 && vy === 0 ? 1 : vx) * 0.15);
        g.rect(-5, -6, 10, 12, PAL.cyan);
        g.rect(-7, -2, 14, 4, PAL.white);
        g.ctx.restore();

        GAME.drawHud(g);
        const pct = clamp(t / DUR, 0, 1);
        g.rectLine(40, 8, W - 80, 5, PAL.greyDim, 1);
        g.rect(41, 9, (W - 82) * pct, 3, PAL.cyan);
        g.textCentered('HOLD ON', W / 2, 22, PAL.grey, 1, 1);

        if (struggleT > 4) {
          g.ctx.globalAlpha = clamp((struggleT - 4) / 2, 0, 1);
          g.textCentered('...TRY: ' + keyLabel(mapping.up) + ' ' + keyLabel(mapping.down) + ' ' +
            keyLabel(mapping.left) + ' ' + keyLabel(mapping.right), W / 2, H - 26, PAL.yellow, 1, 1);
          g.ctx.globalAlpha = 1;
        }
        if (t < 3) {
          g.ctx.globalAlpha = clamp(1 - t / 3, 0, 1) * 0.5 + 0.5;
          g.textCentered('THE CONTROLS ARE NOT WHAT THEY WERE', W / 2, H / 2 - 20, PAL.red, 1, 1);
          g.ctx.globalAlpha = 1;
        }
      }
    };
  }

  global.makeAntigravScene = makeAntigravScene;
})(window);
