/*
 * Boot, game loop and the flow that stitches every scene together.
 * The fixed spine is title -> first world -> timeblast -> other world
 * -> timeblast -> (antigrav/shrink, random order) -> timeblast ->
 * shadow boss -> timeblast -> dwarf finale -> ending -> restart.
 * Path choice at the title and the antigrav remap are randomised per
 * playthrough, which is as close as this gets to the "different every
 * time" beginnings everyone on the podcast remembered differently.
 */
(function () {
  const { Gfx, Input, SceneManager, State, W, H } = GAME;

  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  const g = new Gfx(ctx);
  const input = new Input();
  const mgr = new SceneManager(g, input);

  // ---- mouse: map CSS pixels to the internal 320x200 surface ----------
  function updateMouseFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * W;
    input.mouse.y = ((e.clientY - r.top) / r.height) * H;
  }
  window.addEventListener('mousemove', updateMouseFromEvent);
  window.addEventListener('mousedown', (e) => {
    updateMouseFromEvent(e);
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });

  // ---- flow control -----------------------------------------------------
  function startIntro(world, onDone) {
    mgr.goto(world === 'cyber' ? makeSpeederScene(onDone) : makeDungeonScene(onDone));
  }

  function toTimeblast(label, onDone) {
    mgr.goto(makeTimeblastScene(onDone, label));
  }

  function startGame() {
    State.path = null;
    mgr.goto(makeTitleScene(onTitleChosen));
  }

  function onTitleChosen(path) {
    toTimeblast('AWAKENING', () => startIntro(path, () => onFirstWorldDone(path)));
  }

  function onFirstWorldDone(firstPath) {
    const otherPath = firstPath === 'cyber' ? 'fantasy' : 'cyber';
    toTimeblast('THE OTHER SIDE', () => startIntro(otherPath, onBothWorldsDone));
  }

  function onBothWorldsDone() {
    const middle = Math.random() < 0.5 ? ['antigrav', 'shrink'] : ['shrink', 'antigrav'];
    toTimeblast('DEEPER IN', () => runMiddle(middle, 0));
  }

  function runMiddle(order, idx) {
    const which = order[idx];
    const onMiddleDone = () => {
      if (idx + 1 < order.length) {
        toTimeblast('FURTHER STILL', () => runMiddle(order, idx + 1));
      } else {
        toTimeblast('SOMETHING IS WAITING', onShadowBoss);
      }
    };
    mgr.goto(which === 'antigrav' ? makeAntigravScene(onMiddleDone) : makeShrinkScene(onMiddleDone));
  }

  function onShadowBoss() {
    mgr.goto(makeShadowScene(() => toTimeblast('INTO THE MOUNTAIN', onDwarf)));
  }

  function onDwarf() {
    mgr.goto(makeDwarfScene(() => mgr.goto(makeEndingScene(startGame))));
  }

  // ---- click-to-boot (Web Audio needs a user gesture) -------------------
  const bootMsg = document.getElementById('boot-msg');
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    I_AUDIO.init();
    I_AUDIO.resume();
    bootMsg.style.display = 'none';
    startGame();
    requestAnimationFrame(loop);
  }
  canvas.addEventListener('click', boot);
  bootMsg.addEventListener('click', boot);
  window.addEventListener('keydown', boot, { once: true });

  // ---- main loop ----------------------------------------------------------
  let last = 0;
  function loop(ts) {
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    mgr.update(dt);
    mgr.draw();
    GAME.particles.update(dt);
    GAME.particles.draw(g);

    // tiny crosshair cursor -- the CSS cursor is hidden over the canvas
    const mx = input.mouse.x, my = input.mouse.y;
    g.line(mx - 4, my, mx + 4, my, GAME.PAL.cyan, 1);
    g.line(mx, my - 4, mx, my + 4, GAME.PAL.cyan, 1);

    input.endFrame();
    requestAnimationFrame(loop);
  }
})();
