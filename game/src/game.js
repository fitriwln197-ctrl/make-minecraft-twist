// The run: title, playing, paused, won and the cinder-vent failure. Mining, building, planting,
// the gravity flip, gems, hearts, the clock and the camera all live here; nothing draws and
// nothing reads the keyboard — main.js feeds it controls and render.js paints the result.
import {
  AIR, BLOCKS, CAMERA_FOLLOW, CAMERA_LEAD, CAMERA_LEAN, CINDER, DIG_EVERY, EMBERGEM, GEMS_TOTAL,
  HOTBAR, HURT_EVERY, PLACE_EVERY, PLAYER, START_STOCK, TILE, VIEW, WORLD,
} from './constants.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createGame(random, audio) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const camera = { x: 0, y: 0, shake: 0 };
  const particles = [];
  const run = {
    mode: MODE_TITLE,
    gems: 0,
    deep: 0,
    sky: 0,
    time: 0,
    dug: 0,
    placed: 0,
    flips: 0,
    planted: 0,
    hp: PLAYER.maxHp,
    hurtClock: 0,
    slot: 0,
    stock: {},
    message: '',
    messageTime: 0,
  };
  let gravity = 1;
  let digClock = 0;
  let placeClock = 0;

  const stockOf = (id) => run.stock[id] ?? 0;

  function say(text, seconds = 2.2) {
    run.message = text;
    run.messageTime = seconds;
  }

  function spawnPoint() {
    return Math.round(world.width / 2) + 3;
  }

  function reset() {
    world.generate();
    gravity = 1;
    run.mode = MODE_TITLE;
    run.gems = 0;
    run.deep = 0;
    run.sky = 0;
    run.time = 0;
    run.dug = 0;
    run.placed = 0;
    run.flips = 0;
    run.planted = 0;
    run.hp = PLAYER.maxHp;
    run.hurtClock = 0;
    run.slot = 0;
    run.stock = {};
    for (const id of HOTBAR) run.stock[id] = START_STOCK;
    run.message = '';
    run.messageTime = 0;
    particles.length = 0;
    digClock = 0;
    placeClock = 0;
    player.spawn(spawnPoint(), 1);
    camera.shake = 0;
    snapCamera();
  }

  /** Start a fresh run from the title (or after a win or a fall). */
  function start() {
    reset();
    run.mode = MODE_PLAY;
    say('Six gems: three deep in the granite, three in the sky. G flips gravity.', 5);
    audio.start();
  }

  /** Open cells above (or below) the digger, capped at the camera's lean. */
  function headroom() {
    const body = player.body;
    const column = clamp(Math.floor(body.x + PLAYER.width / 2), 0, world.width - 1);
    let open = 0;
    if (gravity > 0) {
      for (let y = Math.floor(body.y) - 1; y >= 0 && open < CAMERA_LEAN; y -= 1) {
        if (world.solid(column, y)) break;
        open += 1;
      }
    } else {
      for (let y = Math.floor(body.y + PLAYER.height); y < world.height && open < CAMERA_LEAN; y += 1) {
        if (world.solid(column, y)) break;
        open += 1;
      }
    }
    return open;
  }

  function cameraTarget() {
    const body = player.body;
    const lean = Math.min(CAMERA_LEAN, headroom());
    const tx = (body.x + PLAYER.width / 2) * TILE - VIEW.width / 2 + body.vx * TILE * CAMERA_LEAD;
    const ty = (body.y + PLAYER.height / 2) * TILE - VIEW.height / 2 - gravity * lean * TILE
      + body.vy * TILE * 0.08;
    return {
      x: clamp(tx, 0, world.width * TILE - VIEW.width),
      y: clamp(ty, -TILE * 2, world.height * TILE - VIEW.height + TILE * 2),
    };
  }

  function snapCamera() {
    const target = cameraTarget();
    camera.x = target.x;
    camera.y = target.y;
  }

  function follow(dt) {
    const target = cameraTarget();
    const k = Math.min(1, CAMERA_FOLLOW * dt);
    camera.x += (target.x - camera.x) * k;
    camera.y += (target.y - camera.y) * k;
    camera.shake = Math.max(0, camera.shake - dt * 1.8);
  }

  function cellAt(sx, sy) {
    return { x: Math.floor((sx + camera.x) / TILE), y: Math.floor((sy + camera.y) / TILE) };
  }

  function burst(cx, cy, color, count, power, bias = 0) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = power * (0.4 + random() * 0.9);
      particles.push({
        x: cx + 0.5 + (random() - 0.5) * 0.6,
        y: cy + 0.5 + (random() - 0.5) * 0.6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + bias,
        life: 0.35 + random() * 0.45,
        maxLife: 0.8,
        color,
        size: 0.1 + random() * 0.16,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += gravity * 7 * dt;
      p.vx *= 1 - 1.7 * dt;
    }
  }

  function win() {
    run.mode = MODE_WON;
    run.time = Math.round(run.time * 10) / 10;
    audio.win();
    for (const gem of world.state.gems) burst(gem.x, gem.y, '#bff8ff', 6, 1.3);
  }

  function lose() {
    run.mode = MODE_LOST;
    run.time = Math.round(run.time * 10) / 10;
    camera.shake = 1;
    audio.lose();
    burst(player.body.x + PLAYER.width / 2, player.body.y + PLAYER.height / 2, '#ff7a45', 26, 2.6);
  }

  function hurt() {
    if (run.mode !== MODE_PLAY || run.hurtClock > 0) return;
    run.hp -= 1;
    run.hurtClock = HURT_EVERY;
    camera.shake = 0.8;
    audio.hurt();
    burst(player.body.x + PLAYER.width / 2, player.body.y + PLAYER.height / 2, '#ff9a4c', 14, 2.1);
    if (run.hp <= 0) lose();
    else say('The cinder vents bite — mind the glow', 1.6);
  }

  function collect(cx, cy, id) {
    run.gems += 1;
    if (id === EMBERGEM) run.deep += 1;
    else run.sky += 1;
    burst(cx, cy, BLOCKS[id].tint, 22, 2.3);
    audio.gem();
    if (run.gems >= GEMS_TOTAL) win();
    else say(`${run.gems} of ${GEMS_TOTAL} gems — ${run.gems > 3 ? 'the quarry holds more' : 'keep digging'}`, 2);
  }

  /** Mine the aimed cell if it is in reach; returns the block taken, or AIR. */
  function digAt(cx, cy) {
    if (run.mode !== MODE_PLAY || !player.reaches(cx, cy)) return AIR;
    const id = world.dig(cx, cy);
    if (id === AIR) return AIR;
    run.dug += 1;
    if (BLOCKS[id].gem) {
      collect(cx, cy, id);
    } else {
      if (run.stock[id] !== undefined) run.stock[id] += 1;
      burst(cx, cy, BLOCKS[id].tint, 7, 1.1);
      audio.dig(id);
    }
    return id;
  }

  /** Build with the block in hand, if the cell is in reach and not inside the digger. */
  function placeAt(cx, cy) {
    if (run.mode !== MODE_PLAY || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    const id = HOTBAR[run.slot];
    if (stockOf(id) <= 0) {
      say(`No ${BLOCKS[id].name} left — mine more`, 1.3);
      return false;
    }
    if (!world.place(cx, cy, id)) return false;
    run.stock[id] -= 1;
    run.placed += 1;
    burst(cx, cy, BLOCKS[id].tint, 4, 0.7);
    audio.place();
    return true;
  }

  /** Plant a seed on the empty cell beside gravity's solid ground; it grows away from it. */
  function plantAt(cx, cy) {
    if (run.mode !== MODE_PLAY || !player.reaches(cx, cy)) return false;
    let x = cx;
    let y = cy;
    if (world.get(x, y) !== AIR) {
      x = cx;
      y = cy - gravity; // aiming at the ground itself: plant on top of it
    }
    if (!world.plant(x, y, gravity)) return false;
    run.planted += 1;
    audio.plant();
    say('Seed planted — it grows away from the ground', 2);
    return true;
  }

  /** The twist: gravity turns over; the digger, dust and every loose block go with it. */
  function flip() {
    if (run.mode !== MODE_PLAY) return;
    gravity = -gravity;
    player.body.dir = gravity;
    player.body.vy = -gravity * 3.4;
    player.body.onGround = false;
    run.flips += 1;
    camera.shake = 0.6;
    audio.flip();
    say(gravity > 0 ? 'Gravity down — fall back to the quarry' : 'Gravity up — the sky island pulls', 2.2);
  }

  /** Anything overlapping a cinder vent cell takes a heart. */
  function checkVents() {
    const body = player.body;
    const x0 = Math.floor(body.x);
    const x1 = Math.floor(body.x + PLAYER.width - 1e-4);
    const y0 = Math.floor(body.y);
    const y1 = Math.floor(body.y + PLAYER.height - 1e-4);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) === CINDER) {
          hurt();
          return;
        }
      }
    }
  }

  function step(dt, controls) {
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
    if (run.hurtClock > 0) run.hurtClock = Math.max(0, run.hurtClock - dt);
    if (run.mode !== MODE_PLAY) {
      updateParticles(dt);
      return;
    }
    run.time += dt;
    if (controls.slot >= 0) run.slot = clamp(controls.slot, 0, HOTBAR.length - 1);

    player.update(dt, controls.move, controls.jump);

    const aim = cellAt(controls.mouse.x, controls.mouse.y);
    digClock = Math.max(0, digClock - dt);
    placeClock = Math.max(0, placeClock - dt);
    if (controls.dig && digClock === 0) digClock = digAt(aim.x, aim.y) !== AIR ? DIG_EVERY : 0;
    if (controls.place && placeClock === 0) placeClock = placeAt(aim.x, aim.y) ? PLACE_EVERY : 0;

    world.settle(dt, gravity);
    world.tickTrees(dt);
    checkVents();
    updateParticles(dt);
    follow(dt);
  }

  reset();

  return {
    world,
    player,
    camera,
    particles,
    run,
    step,
    reset,
    start,
    flip,
    digAt,
    placeAt,
    plantAt,
    hurt,
    cellAt,
    snapCamera,
    stockOf,
    get gravity() {
      return gravity;
    },
  };
}
