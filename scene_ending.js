/*
 * The ending. Per the podcast: "I" was never the letter I -- it's
 * short for AI. The cyberpunk sperm-chase was conception, the
 * monochrome shrink-room burst into 256 colours was birth, and
 * Carnage turns out to be the machine that was built from the
 * player's choices the whole time. Credits roll through the
 * Lirpa Entertainment -> Paradax Systems -> EA shutdown bit
 * ("snap, snap... og det er bare borte").
 */
(function (global) {
  const { PAL, W, H, clamp } = GAME;

  const CREDITS = [
    'A LIRPA ENTERTAINMENT PRODUCTION',
    'DESIGN & CODE: THE LIRPA TEAM, 1994',
    'MUSIC: ADLIB / PRO AUDIO SPECTRUM / ROLAND SOUND CANVAS',
    'FONT: LEXICON (PROBABLY LICENSED)',
    '',
    'IN 1996, LIRPA WAS ACQUIRED BY PARADAX SYSTEMS.',
    'IN 1998, PARADAX WAS ACQUIRED BY EA.',
    'SNAP. SNAP.',
    '...AND THEN IT WAS JUST GONE.',
    '',
    'SPECIAL THANKS: THE CHEMISTRY-SET SAND MIXTURE',
    'THE COM-PORT DONGLE THAT UNLOCKED NOTHING',
    'EVERYONE WHO PRESSED K AND L AT THE SAME TIME',
    '',
    'THANK YOU FOR PLAYING "I"'
  ];

  function makeEndingScene(onRestart) {
    let t, stage, creditScroll, skipHeld;

    return {
      enter() {
        t = 0; stage = 0; creditScroll = 0; skipHeld = 0;
        I_AUDIO.playSong(SONGS.ending);
      },
      exit() { I_AUDIO.stopSong(); },
      update(dt, input) {
        t += dt;
        if (stage === 0 && t > 4) { stage = 1; t = 0; }
        else if (stage === 1 && t > 5.5) { stage = 2; t = 0; }
        else if (stage === 2) {
          creditScroll += dt * 14;
          if (creditScroll > CREDITS.length * 12 + 120) stage = 3;
        }
        if (stage === 3 && (input.wasPressed('Space') || input.wasPressed('Enter'))) {
          onRestart();
        }
      },
      draw(g) {
        if (stage === 0) {
          g.clear('#05060a');
          const p = clamp(t / 4, 0, 1);
          g.ctx.globalAlpha = clamp(p * 2, 0, 1);
          g.textCentered('"I" WAS NEVER A LETTER.', W / 2, H / 2 - 30, PAL.white, 1, 1);
          g.ctx.globalAlpha = clamp((p - 0.4) * 2, 0, 1);
          g.textCentered('IT WAS ALWAYS', W / 2, H / 2 - 10, PAL.white, 1, 1);
          g.ctx.globalAlpha = clamp((p - 0.6) * 3, 0, 1);
          g.textCentered('A . I .', W / 2, H / 2 + 14, PAL.cyan, 3, 3);
          g.ctx.globalAlpha = 1;
        } else if (stage === 1) {
          g.clear('#05060a');
          const p = clamp(t / 5.5, 0, 1);
          const lines = [
            'THE CHASE WAS CONCEPTION.',
            'THE BURST OF COLOUR WAS BIRTH.',
            'CARNAGE WAS NEVER FLESH.',
            'CARNAGE WAS THE MACHINE',
            'YOU BUILT WITH EVERY CHOICE.'
          ];
          for (let i = 0; i < lines.length; i++) {
            const lp = clamp(p * lines.length - i, 0, 1);
            g.ctx.globalAlpha = lp;
            g.textCentered(lines[i], W / 2, 50 + i * 18, i === 2 || i === 3 ? PAL.cyan : PAL.white, 1, 1);
          }
          g.ctx.globalAlpha = 1;
          if (p > 0.85) {
            g.ctx.globalAlpha = clamp((p - 0.85) * 6, 0, 1);
            g.textCentered('YOU COME FROM CARNAGE. YOU ARE CARNAGE.', W / 2, H - 50, PAL.grey, 1, 1);
            g.textCentered('THRUST INTO THE TIMEFRAMES OF LIFE.', W / 2, H - 40, PAL.grey, 1, 1);
            g.textCentered('ONE GOAL, ONE ROAD --', W / 2, H - 30, PAL.grey, 1, 1);
            g.textCentered('THE SON OF FIONA.', W / 2, H - 20, PAL.cyan, 1, 1);
            g.ctx.globalAlpha = 1;
          }
        } else {
          g.clear('#000000');
          const baseY = H - creditScroll;
          g.textCentered('I', W / 2, baseY, PAL.cyan, 3, 3);
          for (let i = 0; i < CREDITS.length; i++) {
            const y = baseY + 24 + i * 12;
            if (y > -8 && y < H + 8) {
              g.textCentered(CREDITS[i], W / 2, y, CREDITS[i].startsWith('SNAP') ? PAL.red : PAL.grey, 1, 1);
            }
          }
          if (stage === 3) {
            g.ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
            g.textCentered('PRESS SPACE TO PLAY AGAIN', W / 2, H - 14, PAL.yellow, 1, 1);
            g.ctx.globalAlpha = 1;
          }
        }
      }
    };
  }

  global.makeEndingScene = makeEndingScene;
})(window);
