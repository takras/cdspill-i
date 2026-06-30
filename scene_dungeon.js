/*
 * Fantasy intro: "Dungeon Crawler-stemning". Ekroll's memory of this
 * bit: small monsters called "tøffelgutta" that you can't actually
 * hurt until you invert their gravity, at which point up is down and
 * everything finally makes sense -- mostly.
 */
(function (global) {
  const { PAL, W, H, clamp, aabb } = GAME;

  function makeDungeonScene(onDone) {
    let t = 0, _fired = false;
    let player, enemies, fieldT, fieldCD, doorOpen, itemTaken, attackFlash, msgT;
    const ROOM = { x: 18, y: 30, w: W - 36, h: H - 60 };
    const DOOR = { x: ROOM.x + ROOM.w - 6, y: ROOM.y + ROOM.h / 2 - 12, w: 8, h: 24 };
    const ITEM_POS = { x: ROOM.x + 24, y: ROOM.y + 20 };

    function spawnEnemies(n) {
      const list = [];
      for (let i = 0; i < n; i++) {
        list.push({
          x: ROOM.x + 40 + (i % 3) * 50 + Math.random() * 10,
          y: ROOM.y + 20 + Math.floor(i / 3) * 40 + Math.random() * 10,
          inverted: 0, alive: true, wob: Math.random() * 10
        });
      }
      return list;
    }

    return {
      enter() {
        t = 0; fieldT = 0; fieldCD = 0; doorOpen = false; itemTaken = false; attackFlash = 0; msgT = 3.4;
        player = { x: ROOM.x + 10, y: ROOM.y + ROOM.h / 2, hp: 3, hurtT: 0 };
        enemies = spawnEnemies(4);
        I_AUDIO.playSong(SONGS.fantasy);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (msgT > 0) msgT -= dt;
        if (fieldCD > 0) fieldCD -= dt;
        if (fieldT > 0) fieldT -= dt;
        if (player.hurtT > 0) player.hurtT -= dt;
        if (attackFlash > 0) attackFlash -= dt;

        let dx = 0, dy = 0;
        if (input.isDown('ArrowLeft') || input.isDown('KeyA')) dx -= 1;
        if (input.isDown('ArrowRight') || input.isDown('KeyD')) dx += 1;
        if (input.isDown('ArrowUp') || input.isDown('KeyW')) dy -= 1;
        if (input.isDown('ArrowDown') || input.isDown('KeyS')) dy += 1;
        const len = Math.hypot(dx, dy) || 1;
        const spd = 56;
        player.x = clamp(player.x + (dx / len) * spd * dt, ROOM.x + 4, ROOM.x + ROOM.w - 4);
        player.y = clamp(player.y + (dy / len) * spd * dt, ROOM.y + 4, ROOM.y + ROOM.h - 4);

        if ((input.wasPressed('Space')) && fieldCD <= 0) {
          fieldT = 1.1; fieldCD = 2.0;
          I_AUDIO.sfx('powerup');
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - player.x, e.y - player.y);
            if (d < 46) e.inverted = 1.6;
          }
        }
        if (input.wasPressed('KeyX') || input.wasPressed('Enter')) {
          attackFlash = 0.15;
          I_AUDIO.sfx('hit');
          for (const e of enemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.x - player.x, e.y - player.y);
            if (d < 20 && e.inverted > 0) {
              e.alive = false;
              GAME.particles.burst(e.x, e.y, PAL.green, 10, { speed: 70, life: 0.4 });
            }
          }
        }

        for (const e of enemies) {
          if (!e.alive) continue;
          e.wob += dt * 6;
          if (e.inverted > 0) { e.inverted -= dt; continue; }
          const d = Math.hypot(player.x - e.x, player.y - e.y) || 1;
          const espd = 26;
          e.x += ((player.x - e.x) / d) * espd * dt;
          e.y += ((player.y - e.y) / d) * espd * dt;
          if (d < 12 && player.hurtT <= 0) {
            player.hp -= 1; player.hurtT = 1.0;
            I_AUDIO.sfx('hurt');
          }
        }

        if (!itemTaken && Math.hypot(player.x - ITEM_POS.x, player.y - ITEM_POS.y) < 12) {
          itemTaken = true;
          GAME.State.addItem(GAME.ITEMS.fireball);
        }

        doorOpen = enemies.every((e) => !e.alive);
        if (doorOpen && !_fired && aabb(player.x - 4, player.y - 4, 8, 8, DOOR.x, DOOR.y, DOOR.w, DOOR.h)) {
          _fired = true; onDone();
        }
      },
      draw(g) {
        g.clear('#160f22');
        g.rect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, '#241634');
        g.rectLine(ROOM.x, ROOM.y, ROOM.w, ROOM.h, PAL.purple, 2);
        for (let i = 0; i < 6; i++) g.rect(ROOM.x + 10 + i * 30, ROOM.y + ROOM.h - 8, 4, 8, '#3a2550');

        // door
        g.rect(DOOR.x, DOOR.y, DOOR.w, DOOR.h, doorOpen ? PAL.greenDim : '#2a1c3e');
        g.rectLine(DOOR.x, DOOR.y, DOOR.w, DOOR.h, doorOpen ? PAL.green : PAL.greyDim, 1);

        if (!itemTaken) GAME.ITEMS.fireball.draw(g, ITEM_POS.x, ITEM_POS.y);

        for (const e of enemies) {
          if (!e.alive) continue;
          const bob = Math.sin(e.wob) * 1.5;
          const inv = e.inverted > 0;
          g.ctx.save();
          g.ctx.translate(e.x, e.y + bob);
          if (inv) g.ctx.rotate(Math.PI);
          g.rect(-6, -5, 12, 9, inv ? PAL.greenDim : PAL.green);
          g.rect(-6, 3, 12, 2, '#0c1a0a');
          g.rect(-3, -2, 2, 2, PAL.black);
          g.rect(2, -2, 2, 2, PAL.black);
          g.ctx.restore();
          if (inv) g.text('!', e.x - 1, e.y - 14, PAL.yellow, 1, 0);
        }

        // player (Carnage, fantasy garb)
        const flick = player.hurtT > 0 && Math.floor(t * 14) % 2 === 0;
        if (!flick) {
          g.rect(player.x - 4, player.y - 8, 8, 10, PAL.flesh);
          g.rect(player.x - 5, player.y - 2, 10, 6, '#5a3a2a');
          g.circle(player.x, player.y - 11, 3, PAL.flesh);
          if (fieldT > 0) g.circle(player.x, player.y, 30 * (fieldT / 1.1), 'rgba(95,226,63,0.18)');
        }
        if (attackFlash > 0) g.circle(player.x, player.y, 20, 'rgba(255,255,255,0.25)');

        GAME.drawHud(g);
        g.text('WASD/ARROWS MOVE', 4, 6, PAL.grey, 1, 1);
        g.text('SPACE=INVERT  X=STRIKE', 4, 14, PAL.grey, 1, 1);
        g.text('HP ' + Math.max(0, player.hp), W - 36, 6, PAL.red, 1, 1);

        if (msgT > 0) {
          g.ctx.globalAlpha = clamp(msgT, 0, 1);
          g.textCentered('INVERT THEIR GRAVITY, THEN STRIKE', W / 2, 22, PAL.yellow, 1, 1);
          g.ctx.globalAlpha = 1;
        }
        if (doorOpen) {
          g.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6);
          g.textCentered('THE DOOR IS OPEN', W / 2, H - 24, PAL.green, 1, 1);
          g.ctx.globalAlpha = 1;
        }
      }
    };
  }

  global.makeDungeonScene = makeDungeonScene;
})(window);
