/*
 * The dwarf in the mountain -- "Souls before Souls". A punishing
 * spiral climb (wrong doors start a gas countdown) followed by a
 * boss who actually has a clever counter buried in the lore: pass
 * your own death-timer onto him and he goes first. There is also a
 * secret dragon-mount shortcut for anyone who mashes K+L like Ekroll
 * swears he did in 1994.
 */
(function (global) {
  const { PAL, W, H, clamp, lerp } = GAME;

  function makeDwarfScene(onDone) {
    let phase, t, _fired = false, progress, gates, spawnT, px, dragonPrompt, dragonT, dragonWin,
      bossHp, bossMaxHp, playerHp, atkCD, dwarfAtkCD, transferMsgT, dwarfX, beaten, beatT, respawnFlash;
    const CLIMB_TARGET = 34;

    function resetGasPenalty() {
      GAME.State.deathTimer = null;
      respawnFlash = 0.5;
      progress = Math.max(0, progress - 6);
      I_AUDIO.sfx('death');
    }

    return {
      enter() {
        phase = 'climb'; t = 0; progress = 0; gates = []; spawnT = 0; px = W / 2;
        dragonPrompt = null; dragonT = 0; dragonWin = false; respawnFlash = 0;
        bossHp = 14; bossMaxHp = 14; playerHp = 4; atkCD = 0; dwarfAtkCD = 2.2;
        transferMsgT = 0; dwarfX = W / 2; beaten = false; beatT = 0;
        GAME.State.deathTimer = null;
        I_AUDIO.playSong(SONGS.dwarf);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (respawnFlash > 0) respawnFlash -= dt;

        if (phase === 'climb') {
          if (input.isDown('ArrowLeft') || input.isDown('KeyA')) px -= 100 * dt;
          if (input.isDown('ArrowRight') || input.isDown('KeyD')) px += 100 * dt;
          px = clamp(px, 16, W - 16);
          progress += dt * (input.isDown('ArrowUp') || input.isDown('KeyW') ? 2.4 : 1.0);

          if (GAME.State.deathTimer) {
            GAME.State.deathTimer.t += dt;
            if (GAME.State.deathTimer.t >= GAME.State.deathTimer.max) resetGasPenalty();
          }

          spawnT -= dt;
          if (spawnT <= 0) {
            spawnT = lerp(0.85, 0.55, clamp(progress / CLIMB_TARGET, 0, 1));
            const wrong = Math.random() < 0.3;
            gates.push({ x: 24 + Math.random() * (W - 48), y: -10, wrong, vy: 60 + progress * 1.4 });
          }
          // rare dragon-mount shortcut prompt
          if (!dragonPrompt && Math.random() < 0.0035 && progress > 6) {
            dragonPrompt = { x: 24 + Math.random() * (W - 48), y: -10, vy: 50 };
          }
          if (dragonPrompt) {
            dragonPrompt.y += dragonPrompt.vy * dt;
            if (Math.abs(dragonPrompt.x - px) < 16 && Math.abs(dragonPrompt.y - (H - 30)) < 16) {
              if (input.isDown('KeyK') && input.isDown('KeyL')) {
                dragonWin = true;
                I_AUDIO.sfx('dragon');
                progress = CLIMB_TARGET;
              }
            }
            if (dragonPrompt.y > H + 10) dragonPrompt = null;
          }

          for (let i = gates.length - 1; i >= 0; i--) {
            const gt = gates[i];
            gt.y += gt.vy * dt;
            if (Math.abs(gt.x - px) < 12 && gt.y > H - 36 && gt.y < H - 18 && !gt.hit) {
              gt.hit = true;
              if (gt.wrong) {
                if (!GAME.State.deathTimer) {
                  GAME.State.deathTimer = { t: 0, max: 6.5 };
                  GAME.State.addItem(GAME.ITEMS.timer);
                  I_AUDIO.sfx('error');
                }
              } else {
                I_AUDIO.sfx('tick');
              }
            }
            if (gt.y > H + 10) gates.splice(i, 1);
          }

          if (progress >= CLIMB_TARGET) {
            phase = 'boss';
          }
        } else if (phase === 'boss') {
          if (beaten) {
            beatT += dt;
            if (beatT > 1.8 && !_fired) { _fired = true; onDone(); }
            return;
          }
          if (atkCD > 0) atkCD -= dt;
          if (transferMsgT > 0) transferMsgT -= dt;
          dwarfAtkCD -= dt;

          if (input.isDown('ArrowLeft') || input.isDown('KeyA')) px -= 90 * dt;
          if (input.isDown('ArrowRight') || input.isDown('KeyD')) px += 90 * dt;
          px = clamp(px, 16, W - 16);
          dwarfX = W / 2 + Math.sin(t * 0.7) * (W / 2 - 36);

          if (GAME.State.deathTimer) GAME.State.deathTimer.t += dt;

          if ((input.wasPressed('Space') || input.wasPressed('KeyX')) && atkCD <= 0 && Math.abs(px - dwarfX) < 26) {
            atkCD = 0.4;
            if (GAME.State.deathTimer && GAME.State.deathTimer.t < GAME.State.deathTimer.max) {
              bossHp = 0;
              GAME.State.deathTimer = null;
              GAME.State.dropItem('timer');
              transferMsgT = 2.2;
              I_AUDIO.sfx('powerup');
            } else {
              bossHp -= 1;
              I_AUDIO.sfx('hit');
            }
          }
          if (GAME.State.deathTimer && GAME.State.deathTimer.t >= GAME.State.deathTimer.max) {
            resetGasPenalty();
            playerHp -= 1;
          }

          if (dwarfAtkCD <= 0) {
            dwarfAtkCD = 1.8;
            if (Math.abs(px - dwarfX) < 30) { playerHp -= 1; I_AUDIO.sfx('hurt'); }
          }

          if (bossHp <= 0 && !beaten) {
            beaten = true; beatT = 0;
            I_AUDIO.sfx('win');
            GAME.particles.burst(dwarfX, H - 60, PAL.orange, 36, { speed: 110, life: 0.9 });
          }
          if (playerHp <= 0) playerHp = 1;
        }
      },
      draw(g) {
        if (phase === 'climb') {
          g.clear('#1a1410');
          for (let i = 0; i < 5; i++) g.line(0, 20 + i * 30, W, 30 + i * 26, '#2a2018', 1);
          g.rect(0, 0, 14, H, '#241c14');
          g.rect(W - 14, 0, 14, H, '#241c14');

          for (const gt of gates) {
            g.rect(gt.x - 10, gt.y - 4, 20, 8, gt.wrong ? PAL.red : PAL.greenDim);
            g.rectLine(gt.x - 10, gt.y - 4, 20, 8, gt.wrong ? PAL.white : PAL.green, 1);
          }
          if (dragonPrompt) {
            g.circle(dragonPrompt.x, dragonPrompt.y, 8, PAL.orange);
            g.text('K+L', dragonPrompt.x - 7, dragonPrompt.y - 2, PAL.black, 1, 0);
          }

          const flick = respawnFlash > 0 && Math.floor(t * 16) % 2 === 0;
          if (!flick) {
            g.rect(px - 5, H - 30, 10, 12, PAL.flesh);
            g.rect(px - 6, H - 20, 12, 6, '#3a2a1a');
          }

          GAME.drawHud(g);
          g.rectLine(40, 8, W - 80, 5, PAL.greyDim, 1);
          g.rect(41, 9, (W - 82) * clamp(progress / CLIMB_TARGET, 0, 1), 3, PAL.orange);
          g.textCentered('THE SPIRAL CLIMB', W / 2, 22, PAL.grey, 1, 1);
          g.text('GREEN = SAFE   RED = GAS LEAK', 4, 6, PAL.grey, 1, 1);
          if (dragonWin) {
            g.ctx.globalAlpha = 0.8;
            g.textCentered('DRAGON MOUNTED -- CHEESED IT', W / 2, H / 2, PAL.orange, 1, 1);
            g.ctx.globalAlpha = 1;
          }
        } else {
          g.clear('#120c08');
          for (let i = 0; i < 8; i++) g.circle(20 + i * 38, H - 6, 14, '#1c140c');
          g.rectLine(0, 0, W, H, '#3a2a18', 2);

          const dc = atkCD > 0.25 ? PAL.white : '#5a3a1c';
          g.rect(dwarfX - 9, H - 60, 18, 24, dc);
          g.rect(dwarfX - 11, H - 38, 22, 8, '#241608');
          g.circle(dwarfX, H - 64, 6, '#caa06a');
          g.rect(dwarfX - 3, H - 66, 2, 2, PAL.red);
          g.rect(dwarfX + 1, H - 66, 2, 2, PAL.red);

          g.rect(px - 5, H - 22, 10, 12, PAL.flesh);
          g.rect(px - 6, H - 12, 12, 6, '#2a3a5a');

          GAME.drawHud(g);
          g.rectLine(W / 2 - 50, 8, 100, 6, PAL.greyDim, 1);
          g.rect(W / 2 - 49, 9, 98 * clamp(bossHp / bossMaxHp, 0, 1), 4, PAL.orange);
          g.text('THE DWARF', W / 2 - 18, 16, PAL.orange, 1, 1);
          g.text('HP ' + Math.max(0, playerHp), W - 36, 6, PAL.red, 1, 1);
          g.text('SPACE TO STRIKE', 4, 6, PAL.grey, 1, 1);

          if (GAME.State.deathTimer) {
            g.ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 8);
            g.textCentered('YOU CARRY THE GAS TIMER -- HIT HIM', W / 2, H - 26, PAL.red, 1, 1);
            g.ctx.globalAlpha = 1;
          }
          if (transferMsgT > 0) {
            g.ctx.globalAlpha = clamp(transferMsgT, 0, 1);
            g.textCentered('TIMER TRANSFERRED. HIS PROBLEM NOW.', W / 2, H / 2 - 30, PAL.yellow, 1, 1);
            g.ctx.globalAlpha = 1;
          }
          if (beaten) {
            g.ctx.globalAlpha = clamp(beatT / 0.6, 0, 1);
            g.textCentered('SOULS BEFORE SOULS', W / 2, H / 2, PAL.white, 1, 2);
            g.ctx.globalAlpha = 1;
          }
        }
      }
    };
  }

  global.makeDwarfScene = makeDwarfScene;
})(window);
