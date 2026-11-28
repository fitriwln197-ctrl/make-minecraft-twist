// The four staged frames behind ?shot=start|play|sky|end. Each one resets a seeded world, then
// plays the real rules forward — dig, build, flip, plant, collect — so every screenshot is a true
// frame of the game and the same seed always produces the same one.
import { AIR, DUST, EMBERGEM, FROSTGEM, TILE, VIEW } from './constants.js';
import { MODE_TITLE } from './game.js';

const STILL = {
  move: 0,
  jump: false,
  dig: false,
  place: false,
  slot: -1,
  mouse: { x: VIEW.width / 2, y: VIEW.height / 2 },
};

function hold(game, seconds, controls = {}) {
  for (let t = 0; t < seconds; t += 1 / 60) game.step(1 / 60, { ...STILL, ...controls });
}

function clear(world, x, y) {
  const id = world.get(x, y);
  if (id === AIR || id === EMBERGEM || id === FROSTGEM) return;
  world.set(x, y, AIR);
}

/** A worked tunnel down to one glowing embergem, with timber posts and a little loose dust. */
function stageMine(game) {
  const { world, player, run } = game;
  const deep = world.state.gems.filter((gem) => gem.kind === 'deep');
  const gem = deep[Math.floor(deep.length / 2)] ?? deep[0];
  const surface = world.state.surface[gem.x];

  for (let y = gem.y + 1; y >= surface + 1; y -= 1) {
    clear(world, gem.x, y);
    clear(world, gem.x + 1, y);
  }
  for (let dy = -2; dy <= 0; dy += 1) {
    for (let dx = -12; dx <= 4; dx += 1) clear(world, gem.x + dx, gem.y + dy);
  }
  for (let dx = -11; dx < -2; dx += 2) clear(world, gem.x + dx, gem.y - 3);

  player.placeAt(gem.x - 3, gem.y + 1 - 1.66, 1);
  game.snapCamera();
  hold(game, 0.4);

  // Timber props and a granite step, built through the game's own reach-checked placement.
  run.slot = 3;
  for (let dx = -9; dx <= -3; dx += 3) {
    game.placeAt(gem.x + dx, gem.y - 1);
    game.placeAt(gem.x + dx, gem.y - 2);
  }
  run.slot = 1;
  game.placeAt(gem.x - 6, gem.y + 1);
  run.slot = 0;
  game.placeAt(gem.x - 5, gem.y + 1);
  for (let i = 0; i < 4; i += 1) world.set(gem.x - 4 + i, gem.y - 2, DUST);

  // One embergem is already in the satchel; this one still glows in the wall.
  const other = deep.find((candidate) => candidate !== gem);
  if (other) {
    player.placeAt(other.x - 1, other.y - 0.35, 1);
    game.digAt(other.x, other.y);
    player.placeAt(gem.x - 3, gem.y + 1 - 1.66, 1);
  }
  game.snapCamera();
  hold(game, 0.24);

  run.time = 78;
  run.message = 'Embergem in the granite — mine it free';
  run.messageTime = 90;
}

/** The twist at work: flipped, hanging under the sky island, with dust climbing to meet it. */
function stageSky(game) {
  const { world, player, run } = game;

  // One embergem already bagged, then back to the turf to make the flip from real ground.
  const deep = world.state.gems.filter((gem) => gem.kind === 'deep');
  if (deep[0]) {
    player.placeAt(deep[0].x - 1, deep[0].y - 0.35, 1);
    game.digAt(deep[0].x, deep[0].y);
  }
  player.spawn(Math.round(world.width / 2) + 3, 1);
  hold(game, 0.4);

  game.flip();
  hold(game, 2.4);

  const px = Math.floor(player.body.x + 0.37);
  const belly = Math.floor(player.body.y) - 1;
  const hangY = player.body.y;

  game.digAt(px - 1, belly);
  game.digAt(px + 1, belly);

  run.slot = 5;
  game.placeAt(px + 2, belly + 2);
  game.placeAt(px + 2, belly + 3);
  game.placeAt(px + 3, belly + 3);
  run.slot = 2;
  for (let i = 0; i < 5; i += 1) {
    world.set(px + 5, belly + 5 + i * 2, DUST);
    world.set(px + 7, belly + 8 + i * 2, DUST);
  }
  hold(game, 0.22);

  const sky = world.state.gems.filter((gem) => gem.kind === 'sky');
  const near = sky.slice().sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
  if (near) {
    player.placeAt(near.x, near.y - 0.3, -1);
    game.digAt(near.x, near.y);
  }
  player.placeAt(px, hangY, -1);
  hold(game, 0.25);
  game.snapCamera();

  // Frame the underside near the top and the quarry far below it: both islands in one shot.
  game.camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, (px + 0.5) * TILE - VIEW.width / 2));
  game.camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, 470));

  run.time = 124;
  run.message = 'Gravity up — the sky island pulls, dust climbs';
  run.messageTime = 90;
}

/** A shift's work: shaft, flip, sky trip, a little build and a grown tree, then the last gem. */
function stageEnd(game) {
  const { world, player, run } = game;

  const shaftX = Math.floor(player.body.x);
  const shaftY = world.state.surface[shaftX] + 1;
  for (let i = 0; i < 7; i += 1) {
    player.placeAt(shaftX, shaftY + i - 1.6, 1);
    game.digAt(shaftX, shaftY + i);
    game.digAt(shaftX + 1, shaftY + i);
  }
  player.placeAt(shaftX, shaftY - 1.6, 1);
  hold(game, 0.4);
  game.flip();
  hold(game, 2.3);
  game.flip();
  hold(game, 2.5);

  player.spawn(Math.round(world.width / 2) + 3, 1);
  hold(game, 0.3);
  const bx = Math.floor(player.body.x);

  // A little turf-and-cloudstone hut on the actual ground of each column, all in reach.
  const ground = world.state.surface;
  run.slot = 1;
  game.placeAt(bx + 2, ground[bx + 2] - 1);
  game.placeAt(bx + 2, ground[bx + 2] - 2);
  game.placeAt(bx + 3, ground[bx + 3] - 1);
  game.placeAt(bx + 3, ground[bx + 3] - 2);
  run.slot = 5;
  game.placeAt(bx + 3, ground[bx + 3] - 3);
  game.placeAt(bx + 2, ground[bx + 2] - 3);
  const treeX = bx + 4;
  game.plantAt(treeX, ground[treeX] - 1);
  hold(game, 3.2);

  run.time = 172.5;
  for (const gem of world.state.gems.slice()) {
    player.placeAt(gem.x, gem.y - 0.25, 1);
    game.digAt(gem.x, gem.y);
  }
  run.time = 172.5;

  player.spawn(Math.round(world.width / 2) + 3, 1);
  game.snapCamera();
  hold(game, 0.3);
  // Slide the frame left so the grown tree stands clear of the win card's stat column.
  game.camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, game.camera.x - 320));
  run.message = '';
  run.messageTime = 0;
}

/** Set `game` to the named scene; anything unknown stages the title. */
export function stageShot(name, game) {
  game.reset();
  if (!name || name === 'start') {
    game.run.mode = MODE_TITLE;
    const body = game.player.body;
    const maxX = Math.max(0, game.world.width * TILE - VIEW.width);
    game.camera.x = Math.max(0, Math.min(maxX, (body.x + 0.37) * TILE - VIEW.width / 2));
    game.camera.y = 470;
    return;
  }
  game.start();
  if (name === 'sky') stageSky(game);
  else if (name === 'end') stageEnd(game);
  else stageMine(game);
}
