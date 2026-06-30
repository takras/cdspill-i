/*
 * Cyberpunk intro: the Tron-ish full-speed chase that everyone in the
 * episode remembered differently. Mr. Mamen's reading: a sperm cell
 * racing an egg -- so the inevitable crash into the big white wall at
 * the end is staged as a birth, not a death.
 */
(function (global) {
  const { PAL, W, H, clamp, lerp } = GAME;

  function makeSpeederScene(onDone) {
    let t = 0, _fired = false;
    let playerX = 0; // -1..1
    let obstacles = [];
    let spawnTimer = 0;
    let speed = 0.34;
    let hits = 0;
    let wallSpawned = false;
    let wallZ = 0;
    let crashing = false;
    let crashT = 0;
    let pickupGiven = false;
    let shakeT = 0;

    const HORIZON_Y = 66, VANISH_X = W / 2;

    function projY(z) { return lerp(H + 4, HORIZON_Y, ease(z)); }
    function halfW(z) { return lerp(150, 3, ease(z)); }
    function ease(z) { return 1 - Math.pow(1 - z, 2.1); }

    function spawn() {
      const r = Math.random();
      if (r < 0.18 && !pickupGiven && !GAME.State.hasItem('plasma')) {
        obstacles.push({ x: (Math.random() * 1.6 - 0.8), z: 0.02, type: 'pickup' });
      } else {
        obstacles.push({ x: (Math.random() * 1.7 - 0.85), z: 0.02, type: 'block' });
      }
    }

    return {
      enter() {
        t = 0; playerX = 0; obstacles = []; spawnTimer = 0; speed = 0.34;
        hits = 0; wallSpawned = false; crashing = false; crashT = 0; pickupGiven = false;
        I_AUDIO.playSong(SONGS.cyberpunk);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        if (crashing) {
          crashT += dt;
          if (crashT > 1.6 && !_fired) { _fired = true; onDone(); }
          return;
        }
        t += dt;
        if (shakeT > 0) shakeT -= dt;
        speed = clamp(0.34 + t * 0.012, 0.34, 0.62);

        if (input.isDown('ArrowLeft') || input.isDown('KeyA')) playerX -= dt * 1.6;
        if (input.isDown('ArrowRight') || input.isDown('KeyD')) playerX += dt * 1.6;
        playerX = clamp(playerX, -0.92, 0.92);

        if (!wallSpawned) {
          spawnTimer -= dt;
          if (spawnTimer <= 0) { spawn(); spawnTimer = lerp(0.55, 0.3, clamp(t / 16, 0, 1)); }
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const o = obstacles[i];
          o.z += dt * speed;
          if (o.z >= 0.92 && o.z < 0.97 && !o.resolved) {
            const dx = Math.abs(o.x - playerX);
            const margin = o.type === 'wall' ? 999 : 0.22;
            if (dx < margin) {
              o.resolved = true;
              if (o.type === 'pickup') {
                GAME.State.addItem(GAME.ITEMS.plasma);
                pickupGiven = true;
                obstacles.splice(i, 1);
                continue;
              } else if (o.type === 'block') {
                hits++;
                shakeT = 0.25;
                I_AUDIO.sfx('hurt');
              }
            }
          }
          if (o.z > 1.05) obstacles.splice(i, 1);
        }

        if (t > 15 && !wallSpawned) {
          wallSpawned = true;
          obstacles.push({ x: 0, z: -0.1, type: 'wall' });
        }
        if (wallSpawned) {
          const w = obstacles.find((o) => o.type === 'wall');
          if (w && w.z >= 0.55 && !crashing) {
            crashing = true;
            crashT = 0;
            I_AUDIO.sfx('timeblast');
          }
        }
      },
      draw(g) {
        const shakeX = shakeT > 0 ? (Math.random() * 6 - 3) : 0;
        g.ctx.save();
        g.ctx.translate(shakeX, 0);

        // sky
        g.clear(PAL.bg0);
        const grad = g.ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
        grad.addColorStop(0, '#1a0e2e');
        grad.addColorStop(1, '#3a1a4a');
        g.ctx.fillStyle = grad;
        g.ctx.fillRect(0, 0, W, HORIZON_Y);
        g.circle(60, 28, 14, PAL.sun);

        // tunnel side walls + rungs (Tron grid)
        g.line(VANISH_X, HORIZON_Y, VANISH_X - halfW(0), H, PAL.magenta, 1);
        g.line(VANISH_X, HORIZON_Y, VANISH_X + halfW(0), H, PAL.magenta, 1);
        for (let i = 0; i <= 10; i++) {
          const z = i / 10;
          const y = projY(z);
          const hw = halfW(z);
          g.line(VANISH_X - hw, y, VANISH_X + hw, y, i % 2 === 0 ? PAL.cyanDim : PAL.purple, 1);
        }
        g.rect(0, HORIZON_Y, W, H - HORIZON_Y, 'rgba(0,0,0,0)');

        // obstacles back-to-front
        const sorted = [...obstacles].sort((a, b) => a.z - b.z);
        for (const o of sorted) {
          const y = projY(Math.max(0, o.z));
          const hw = halfW(Math.max(0, o.z));
          const sx = VANISH_X + o.x * hw;
          const size = lerp(2, 16, ease(Math.max(0, o.z)));
          if (o.type === 'block') {
            g.rect(sx - size / 2, y - size, size, size, PAL.red);
            g.rectLine(sx - size / 2, y - size, size, size, PAL.white, 1);
          } else if (o.type === 'pickup') {
            GAME.ITEMS.plasma.draw(g, sx, y - size / 2);
          } else if (o.type === 'wall') {
            const wAlpha = clamp(ease(Math.max(0, o.z)), 0, 1);
            g.ctx.globalAlpha = wAlpha;
            g.rect(0, HORIZON_Y, W, H - HORIZON_Y, '#ffffff');
            g.ctx.globalAlpha = 1;
          }
        }

        // player speeder
        const py = H - 26;
        const px = VANISH_X + playerX * halfW(0) * 0.5;
        g.rect(px - 6, py, 12, 8, PAL.cyan);
        g.rect(px - 8, py + 6, 16, 3, PAL.white);
        g.circle(px - 7, py + 8, 2, PAL.purple);
        g.circle(px + 7, py + 8, 2, PAL.purple);

        g.ctx.restore();

        GAME.drawHud(g);
        g.text('<- ->  STEER', 4, 6, PAL.grey, 1, 1);
        if (hits > 0) g.text('HITS ' + hits, W - 50, 6, PAL.red, 1, 1);

        if (crashing) {
          g.ctx.globalAlpha = clamp(crashT / 0.6, 0, 1);
          g.rect(0, 0, W, H, '#ffffff');
          g.ctx.globalAlpha = 1;
          if (crashT > 0.5) {
            g.ctx.globalAlpha = clamp((crashT - 0.5) / 0.6, 0, 1);
            g.textCentered('UNLIMITED POWER', W / 2, H / 2, PAL.black, 2, 2);
            g.ctx.globalAlpha = 1;
          }
        } else if (t > 10 && !wallSpawned) {
          g.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6);
          g.textCentered('SOMETHING APPROACHES', W / 2, 30, PAL.red, 1, 1);
          g.ctx.globalAlpha = 1;
        }
      }
    };
  }

  global.makeSpeederScene = makeSpeederScene;
})(window);
