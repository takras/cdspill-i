/*
 * Title screen. The podcast hosts argued for years about how the
 * branching start actually worked: hover the sun (top-left) for the
 * dull-but-pretty fantasy opening, click the silhouette for the
 * cyberpunk one. Do nothing long enough and the game picks for you --
 * "akkurat som litt sånn lotteri".
 */
(function (global) {
  const { PAL, W, H } = GAME;

  function makeTitleScene(onChoose) {
    let t = 0;
    let sunHover = false;
    let figureHover = false;
    let lotteryAt = 14; // seconds of idling before auto-pick
    let chosen = false;
    let flickerSeed = 0;
    let specIndex = 0;
    const specs = [
      'REQUIRES 386 OR BETTER', 'MS-DOS 5.0 / WINDOWS 3.X',
      '4 MB RAM MINIMUM', 'VGA -- THE ONLY OPTION', '2X SPEED CD-ROM',
      'ADLIB / PRO AUDIO SPECTRUM', 'ROLAND SOUND CANVAS SUPPORTED',
      'ONE PLAYER -- A FRIEND MAY JOIN LATER'
    ];

    const sunX = 46, sunY = 40, sunR = 13;
    const figX = 230, figY = 150;

    function pick(path) {
      if (chosen) return;
      chosen = true;
      GAME.State.path = path;
      I_AUDIO.sfx('confirm');
      setTimeout(() => onChoose(path), 250);
    }

    return {
      enter() {
        t = 0; chosen = false; sunHover = false; figureHover = false;
        I_AUDIO.playSong(SONGS.title);
        GAME.State.inventory = [];
        GAME.State.flags = {};
        GAME.State.deathTimer = null;
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (Math.floor(t) !== Math.floor(t - dt)) specIndex = (specIndex + 1) % specs.length;
        const mx = input.mouse.x, my = input.mouse.y;
        sunHover = Math.hypot(mx - sunX, my - sunY) < sunR + 4;
        figureHover = mx > figX - 14 && mx < figX + 14 && my > figY - 30 && my < figY + 10;

        if (sunHover && input.mouse.clicked) pick('fantasy');
        if (figureHover && input.mouse.clicked) pick('cyber');
        if (input.wasPressed('Space') || input.wasPressed('Enter')) {
          pick(Math.random() < 0.5 ? 'cyber' : 'fantasy');
        }
        if (t > lotteryAt && !chosen) pick(Math.random() < 0.5 ? 'cyber' : 'fantasy');
      },
      draw(g) {
        g.clear(PAL.bg0);
        // starfield / grid floor nod to the cyberpunk side
        for (let i = 0; i < 40; i++) {
          const sx = (i * 53) % W;
          const sy = (i * 97) % 120;
          g.rect(sx, sy, 1, 1, PAL.grey);
        }
        for (let i = 0; i < 8; i++) {
          g.line(0, 150 + i * 6, W, 150 + i * 6 - i * 2, PAL.grid, 1);
        }

        // sun, top-left -- hover routes into the fantasy world
        const pulse = 1 + Math.sin(t * 2) * 0.06;
        g.circle(sunX, sunY, sunR * pulse + (sunHover ? 3 : 0), sunHover ? PAL.white : PAL.sun);
        g.circle(sunX, sunY, sunR * pulse - 3, PAL.orange);
        if (sunHover) {
          g.text('FANTASY', sunX - 20, sunY + sunR + 8, PAL.yellow, 1, 1);
        }

        // logo
        g.textCentered('I', W / 2, 56, PAL.cyan, 7, 4);
        g.ctx.globalAlpha = 0.35;
        g.textCentered('I', W / 2 + 2, 58, PAL.magenta, 7, 4);
        g.ctx.globalAlpha = 1;
        g.textCentered('A LIRPA ENTERTAINMENT PRODUCTION', W / 2, 100, PAL.grey, 1, 1);

        // silhouette figure, lower right -- click routes into cyberpunk world
        const fc = figureHover ? PAL.cyan : PAL.greyDim;
        g.rect(figX - 4, figY - 28, 8, 16, fc);
        g.circle(figX, figY - 32, 5, fc);
        g.rect(figX - 7, figY - 12, 5, 16, fc);
        g.rect(figX + 2, figY - 12, 5, 16, fc);
        if (figureHover) g.text('CYBERPUNK', figX - 28, figY + 8, PAL.cyan, 1, 1);

        if (Math.floor(t * 1.6) % 2 === 0) {
          g.textCentered('CLICK THE SUN OR THE FIGURE', W / 2, 174, PAL.white, 1, 1);
        }
        g.textCentered('(OR WAIT -- IT IS A LOTTERY ANYWAY)', W / 2, 184, PAL.greyDim, 1, 1);

        g.text(specs[specIndex], 6, H - 8, PAL.cyanDim, 1, 0);

        if (t > lotteryAt - 4 && !chosen) {
          g.ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 10);
          g.textCentered('DECIDING FOR YOU...', W / 2, 130, PAL.orange, 1, 1);
          g.ctx.globalAlpha = 1;
        }
      }
    };
  }

  global.makeTitleScene = makeTitleScene;
})(window);
