/*
 * The timeblast transition between Fantasy and Cyberpunk. In the
 * podcast nobody could agree whether this was a cutscene, a loading
 * screen, or the actual plot -- so it gets to be all three. Random
 * scripture-flavoured fragments are Sigve's "found Bible verse" bit.
 */
(function (global) {
  const { PAL, W, H, clamp } = GAME;

  const VERSES = [
    'YOU COME FROM CARNAGE',
    'YOU ARE CARNAGE',
    'THRUST INTO THE TIMEFRAMES OF LIFE',
    'ONE GOAL, ONE ROAD',
    'THE SON OF FIONA',
    'TWO MINDS, ONE MACHINE',
    'BIOLOGY ENDS. TECHNOLOGY BEGINS.'
  ];

  function makeTimeblastScene(onDone, label) {
    let t = 0, _fired = false;
    let verse = VERSES[Math.floor(Math.random() * VERSES.length)];
    const dur = 2.4;
    return {
      enter() {
        t = 0;
        I_AUDIO.sfx('timeblast');
      },
      update(dt) {
        t += dt;
        if (t > dur && !_fired) { _fired = true; onDone(); }
      },
      draw(g) {
        const p = clamp(t / dur, 0, 1);
        g.clear('#000000');
        const rings = 14;
        for (let i = 0; i < rings; i++) {
          const rp = (p * 3 + i / rings) % 1;
          const r = rp * 200;
          const hue = (i * 27 + t * 120) % 360;
          g.ctx.strokeStyle = `hsla(${hue},90%,60%,${1 - rp})`;
          g.ctx.lineWidth = 2;
          g.ctx.beginPath();
          g.ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
          g.ctx.stroke();
        }
        g.ctx.globalAlpha = 0.85;
        g.textCentered(label || 'TIMEBLAST', W / 2, H / 2 - 6, PAL.white, 2, 2);
        g.ctx.globalAlpha = 1;
        if (p > 0.35) {
          g.ctx.globalAlpha = clamp((p - 0.35) * 2, 0, 1);
          g.textCentered(verse, W / 2, H / 2 + 18, PAL.cyan, 1, 1);
          g.ctx.globalAlpha = 1;
        }
        GAME.drawHud(g);
      }
    };
  }

  global.makeTimeblastScene = makeTimeblastScene;
})(window);
