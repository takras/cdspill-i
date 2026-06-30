/*
 * Skyggedama -- the shadow boss who throws what Sigve insists is a
 * "svær ninjastjerne" and whose entrance makes the screen flicker.
 * NOTE: the real flicker gag in the episode was a running joke about
 * eye strain. We keep the glitch effect slow and low-contrast on
 * purpose -- no rapid strobing here.
 */
(function (global) {
  const { PAL, W, H, clamp, lerp } = GAME;

  function makeShadowScene(onDone) {
    let t, _fired = false, px, bossX, bossHp, bossMaxHp, playerHp, discs, bolts, fireCD, throwCD,
      glitchT, hitFlash, beaten, beatT, attackCD;

    const ARENA_Y = H - 40;

    return {
      enter() {
        t = 0; px = W / 2; bossX = W / 2; bossHp = 8; bossMaxHp = 8; playerHp = 4;
        discs = []; bolts = []; fireCD = 0; throwCD = 1.4; glitchT = 0; hitFlash = 0;
        beaten = false; beatT = 0; attackCD = 0;
        I_AUDIO.playSong(SONGS.boss);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (glitchT > 0) glitchT -= dt;
        if (hitFlash > 0) hitFlash -= dt;
        if (fireCD > 0) fireCD -= dt;
        if (attackCD > 0) attackCD -= dt;

        if (beaten) {
          beatT += dt;
          if (beatT > 1.8 && !_fired) { _fired = true; onDone(); }
          return;
        }

        if (input.isDown('ArrowLeft') || input.isDown('KeyA')) px -= 95 * dt;
        if (input.isDown('ArrowRight') || input.isDown('KeyD')) px += 95 * dt;
        px = clamp(px, 16, W - 16);

        const hasPlasma = GAME.State.hasItem('plasma');
        if ((input.wasPressed('Space') || input.wasPressed('KeyX')) && fireCD <= 0) {
          fireCD = hasPlasma ? 0.35 : 0.55;
          if (hasPlasma) {
            bolts.push({ x: px, y: ARENA_Y - 10, vy: -190 });
            I_AUDIO.sfx('hit');
          } else if (Math.hypot(px - bossX, 0) < 26) {
            bossHp -= 1; hitFlash = 0.12; glitchT = Math.min(glitchT + 0.35, 0.5);
            I_AUDIO.sfx('hit');
          }
        }

        bossX = W / 2 + Math.sin(t * 1.1) * (W / 2 - 30);
        throwCD -= dt;
        if (throwCD <= 0 && !beaten) {
          throwCD = lerp(1.3, 0.7, clamp((bossMaxHp - bossHp) / bossMaxHp, 0, 1));
          discs.push({ x: bossX, y: 30, vx: (px - bossX) / 38, vy: 70, spin: 0 });
          glitchT = Math.min(glitchT + 0.25, 0.5);
          I_AUDIO.sfx('glitch');
        }

        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.y += b.vy * dt;
          if (Math.abs(b.x - bossX) < 12 && b.y < 36) {
            bossHp -= 1; bolts.splice(i, 1); hitFlash = 0.15; glitchT = Math.min(glitchT + 0.4, 0.5);
            I_AUDIO.sfx('hit');
            continue;
          }
          if (b.y < -10) bolts.splice(i, 1);
        }

        for (let i = discs.length - 1; i >= 0; i--) {
          const d = discs[i];
          d.x += d.vx * dt * 60 * dt * 16;
          d.y += d.vy * dt;
          d.spin += dt * 14;
          if (d.y > ARENA_Y - 14 && d.y < ARENA_Y + 6 && Math.abs(d.x - px) < 10 && attackCD <= 0) {
            playerHp -= 1; attackCD = 1.0;
            I_AUDIO.sfx('hurt');
            discs.splice(i, 1);
            continue;
          }
          if (d.y > H + 10) discs.splice(i, 1);
        }

        if (bossHp <= 0 && !beaten) {
          beaten = true; beatT = 0;
          I_AUDIO.sfx('win');
          GAME.particles.burst(bossX, 30, PAL.magenta, 30, { speed: 100, life: 0.8 });
        }
      },
      draw(g) {
        const jitter = glitchT > 0 ? (Math.random() * 2 - 1) * 1.5 : 0;
        g.ctx.save();
        g.ctx.translate(jitter, 0);

        g.clear('#10081a');
        // mild, slow colour-shift wash instead of a real strobe
        if (glitchT > 0) {
          g.ctx.globalAlpha = 0.12 * (glitchT / 0.5);
          g.rect(0, 0, W, H, PAL.magenta);
          g.ctx.globalAlpha = 1;
        }
        for (let i = 0; i < 6; i++) g.line(0, 20 + i * 4, W, 18 + i * 4, '#2a1838', 1);
        g.rect(0, ARENA_Y, W, H - ARENA_Y, '#1a1024');
        g.line(0, ARENA_Y, W, ARENA_Y, PAL.purple, 1);

        // boss
        const bc = hitFlash > 0 ? PAL.white : '#3a2050';
        g.circle(bossX, 30, 11, bc);
        g.circle(bossX, 30, 7, '#1a0f28');
        g.rect(bossX - 2, 24, 1, 1, PAL.magenta);
        g.rect(bossX + 1, 24, 1, 1, PAL.magenta);

        for (const d of discs) {
          g.ctx.save();
          g.ctx.translate(d.x, d.y);
          g.ctx.rotate(d.spin);
          for (let i = 0; i < 4; i++) {
            g.ctx.rotate(Math.PI / 2);
            g.rect(-1, -6, 2, 6, PAL.magenta);
          }
          g.circle(0, 0, 2, PAL.white);
          g.ctx.restore();
        }
        for (const b of bolts) {
          g.circle(b.x, b.y, 3, PAL.cyan);
          g.circle(b.x, b.y, 1.5, PAL.white);
        }

        // player
        const hurt = attackCD > 0.6;
        g.rect(px - 5, ARENA_Y - 12, 10, 12, hurt ? PAL.white : PAL.flesh);
        g.rect(px - 6, ARENA_Y - 4, 12, 5, '#2a3a5a');

        g.ctx.restore();

        GAME.drawHud(g);
        g.text('<- ->  MOVE', 4, 6, PAL.grey, 1, 1);
        g.text('SPACE  ' + (GAME.State.hasItem('plasma') ? 'PLASMA BOLT' : 'STRIKE'), 4, 14, PAL.grey, 1, 1);
        // boss bar
        g.rectLine(W / 2 - 50, 8, 100, 6, PAL.greyDim, 1);
        g.rect(W / 2 - 49, 9, 98 * clamp(bossHp / bossMaxHp, 0, 1), 4, PAL.magenta);
        g.text('SKYGGEDAMA', W / 2 - 26, 16, PAL.magenta, 1, 1);
        g.text('HP ' + Math.max(0, playerHp), W - 36, 6, PAL.red, 1, 1);

        if (beaten) {
          g.ctx.globalAlpha = clamp(beatT / 0.6, 0, 1);
          g.textCentered('WHAT\'S THAT, WHAT\'S THAT?', W / 2, H / 2, PAL.white, 1, 2);
          g.ctx.globalAlpha = 1;
        }
        if (playerHp <= 0) {
          playerHp = 1; // soft floor -- the show must go on
        }
      }
    };
  }

  global.makeShadowScene = makeShadowScene;
})(window);
