// Boot and the single loop: read controls, advance the run in fixed 1/60 s steps, paint the world
// and the interface. ?seed=N fixes the world; ?shot=start|play|sky|end stages a real frame, paints
// it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER, STEP, TILE, VIEW } from './constants.js';
import { createRandom } from './rng.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_FLIP, ACTION_PAUSE, ACTION_PLANT, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { stageShot } from './scenes.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(createRandom(seed), audio);
const renderer = createRenderer(canvas, seed);
const hud = createHud(canvas, renderer.textures);
window.__skyfall = game;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
  } catch {
    // Storage can be off: a best time then lasts this visit only.
  }
}

function aimForShot(name) {
  const { camera, player, world, gravity } = game;
  const body = player.body;
  const toScreen = (cx, cy) => ({
    x: cx * TILE + TILE / 2 - camera.x,
    y: cy * TILE + TILE / 2 - camera.y,
  });
  if (name === 'play') {
    const deep = world.state.gems.filter((gem) => gem.kind === 'deep');
    const near = deep.slice().sort((a, b) => Math.hypot(a.x - body.x, a.y - body.y) - Math.hypot(b.x - body.x, b.y - body.y))[0];
    if (near) return toScreen(near.x, near.y);
  }
  if (name === 'sky') {
    const px = Math.floor(body.x + PLAYER.width / 2);
    const belly = gravity < 0 ? Math.floor(body.y) - 1 : Math.floor(body.y + PLAYER.height);
    return toScreen(px, belly);
  }
  return { x: VIEW.width / 2, y: VIEW.height / 2 };
}

function runShot(name) {
  const best = readBest();
  stageShot(name, game);
  const mouse = aimForShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse);
    hud.draw(game, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  input.onFirstGesture(() => audio.unlock());
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function finish() {
    if (game.run.mode === MODE_WON && (best === 0 || game.run.time < best)) {
      best = Math.floor(game.run.time);
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const { run } = game;
    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      game.start();
    } else if (actions & ACTION_PAUSE && (run.mode === MODE_PLAY || run.mode === MODE_PAUSED)) {
      run.mode = run.mode === MODE_PLAY ? MODE_PAUSED : MODE_PLAY;
    }
    if (actions & ACTION_FLIP) game.flip();
    if (actions & ACTION_PLANT) {
      const aim = game.cellAt(input.mouse.x, input.mouse.y);
      game.plantAt(aim.x, aim.y);
    }

    while (accumulator >= STEP) {
      const before = run.mode;
      game.step(STEP, input.controls());
      if (before === MODE_PLAY && run.mode !== MODE_PLAY) finish();
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse);
    hud.draw(game, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
