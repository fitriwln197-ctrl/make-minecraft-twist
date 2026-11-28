// The block grid. One seed grows the low quarry and the upside-down sky island, and this file owns
// every change to it: digging, placing, seeds that become trees, cinder vents, and the loose dust
// that falls whichever way gravity points.
import {
  AIR, BLOCKS, CANOPY, CINDER, CLOUDSTONE, DUST, EMBERGEM, FALL_EVERY, FROSTGEM, GEMS_DEEP,
  GEMS_SKY, GRANITE, GROW_TIME, SKYROCK, SOIL, SPROUT, TIMBER, TURF, VOIDROCK, WORLD,
} from './constants.js';

export function createWorld(random) {
  const { width, height } = WORLD;
  const cells = new Uint8Array(width * height);

  const state = {
    cells,
    surface: new Int16Array(width),
    skyBottom: new Int16Array(width).fill(-1),
    gems: [],
    trees: [],
    vents: [],
    fallClock: 0,
  };

  const index = (x, y) => y * width + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : VOIDROCK);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const hot = (x, y) => get(x, y) === CINDER;
  const clampColumn = (x) => Math.max(0, Math.min(width - 1, x));

  /** The quarry: a wandering turf line, soil beneath it, granite all the way to the rim. */
  function carveGround() {
    let ground = WORLD.surface;
    for (let x = 0; x < width; x += 1) {
      ground += random.spread(1) + (random() < 0.16 ? random.spread(1) : 0);
      ground = Math.max(WORLD.surface - 4, Math.min(WORLD.surface + 4, ground));
      state.surface[x] = ground;
      for (let y = ground; y < height; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? TURF : depth < 4 ? SOIL : GRANITE);
      }
      set(x, height - 1, VOIDROCK);
      set(x, height - 2, VOIDROCK);
    }
  }

  /** Empty pockets where the lamplight can reach: the caves worth exploring. */
  function carveCaves() {
    for (let cave = 0; cave < 7; cave += 1) {
      const cx = random.int(8, width - 9);
      const cy = random.int(WORLD.surface + 12, height - 10);
      const rx = random.int(2, 5);
      const ry = random.int(1, 3);
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (y - state.surface[clampColumn(x)] < 7) continue;
          if (get(x, y) === GRANITE) set(x, y, AIR);
        }
      }
    }
  }

  /** Cinder vents: glowing pools deep in the granite that cost a heart to touch. */
  function carveVents() {
    for (let vent = 0; vent < 4; vent += 1) {
      const cx = random.int(10, width - 11);
      const cy = random.int(WORLD.surface + 15, height - 8);
      const rx = random.int(1, 3);
      const ry = random.int(1, 2);
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (y - state.surface[clampColumn(x)] < 12) continue;
          if (get(x, y) === GRANITE || get(x, y) === AIR) set(x, y, CINDER);
        }
      }
      state.vents.push({ x: cx, y: cy });
    }
  }

  /** Dust pockets that wait, until a tunnel or a flip lets them move. */
  function buryDust() {
    for (let pocket = 0; pocket < 9; pocket += 1) {
      const cx = random.int(3, width - 4);
      const cy = state.surface[cx] + 3 + random.int(0, 8);
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue;
          if (get(cx + dx, cy + dy) === GRANITE) set(cx + dx, cy + dy, DUST);
        }
      }
    }
  }

  /** Three embergems, spread across the deep granite and welded into it so no cave swallows them. */
  function buryDeepGems() {
    for (let i = 0; i < GEMS_DEEP; i += 1) {
      const x = clampColumn(Math.round(((i + 0.5) / GEMS_DEEP) * width + random.spread(6)));
      const low = Math.min(height - 8, state.surface[x] + 18);
      const y = random.int(low, height - 8);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) if (get(x + dx, y + dy) !== VOIDROCK) set(x + dx, y + dy, GRANITE);
      }
      set(x, y, EMBERGEM);
      state.gems.push({ x, y, kind: 'deep' });
    }
  }

  /** The sky island: a mirrored lens of skyrock under a cloudstone skin, flat and belly-up. */
  function carveSky() {
    const { skyLeft: left, skyRight: right } = WORLD;
    const mid = (left + right) / 2;
    const half = (right - left) / 2;
    for (let x = left; x <= right; x += 1) {
      const t = (x - mid) / half;
      const belly = Math.sqrt(Math.max(0, 1 - t * t));
      const bottom = WORLD.skyUnderside + Math.round(belly * 1.5);
      const top = Math.max(WORLD.skyTop, bottom - Math.round(belly * 9) - 1);
      for (let y = top; y <= bottom; y += 1) {
        const skin = y <= top + 1 || y >= bottom - 1 || x < left + 4 || x > right - 4;
        set(x, y, skin || random() < 0.05 ? CLOUDSTONE : SKYROCK);
      }
      let fringe = bottom;
      if (random() < 0.45) {
        set(x, bottom + 1, CLOUDSTONE);
        fringe = bottom + 1;
        if (random() < 0.35) {
          set(x, bottom + 2, CLOUDSTONE);
          fringe = bottom + 2;
        }
      }
      state.skyBottom[x] = fringe;
    }
    for (let i = 0; i < GEMS_SKY; i += 1) {
      const spanLeft = left + 12;
      const spanRight = right - 12;
      const x = Math.round(spanLeft + ((i + 0.5) / GEMS_SKY) * (spanRight - spanLeft));
      const bottom = state.skyBottom[x];
      const y = random.int(bottom - 8, bottom - 4);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) if (get(x + dx, y + dy) === AIR) set(x + dx, y + dy, SKYROCK);
      }
      set(x, y, FROSTGEM);
      state.gems.push({ x, y, kind: 'sky' });
    }
  }

  function generate() {
    cells.fill(AIR);
    state.skyBottom.fill(-1);
    state.gems.length = 0;
    state.trees.length = 0;
    state.vents.length = 0;
    state.fallClock = 0;
    carveGround();
    carveCaves();
    carveVents();
    buryDust();
    buryDeepGems();
    carveSky();
  }

  /** Take a block. Turf comes out as soil; gems are taken off the glow list. */
  function dig(x, y) {
    if (!inside(x, y)) return AIR;
    const id = get(x, y);
    if (id === AIR || id === VOIDROCK) return AIR;
    if (id === SPROUT) {
      const at = state.trees.findIndex((tree) => tree.x === x && tree.y === y);
      if (at >= 0) state.trees.splice(at, 1);
    }
    if (id === EMBERGEM || id === FROSTGEM) {
      const at = state.gems.findIndex((gem) => gem.x === x && gem.y === y);
      if (at >= 0) state.gems.splice(at, 1);
    }
    set(x, y, AIR);
    return id === TURF ? SOIL : id;
  }

  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** A seed takes root in an empty cell next to the solid side gravity pulls toward. */
  function plant(x, y, dir) {
    if (!inside(x, y) || get(x, y) !== AIR || !solid(x, y + dir)) return false;
    set(x, y, SPROUT);
    state.trees.push({ x, y, dir, t: 0 });
    return true;
  }

  /** A seed becomes a trunk that grows away from its ground, then a leafy crown. */
  function growTree(tree) {
    const away = -tree.dir;
    const trunk = 3 + ((tree.x * 5 + tree.y * 3) % 3);
    set(tree.x, tree.y, TIMBER);
    let tip = tree.y;
    for (let i = 1; i <= trunk; i += 1) {
      const y = tree.y + away * i;
      if (get(tree.x, y) !== AIR) break;
      set(tree.x, y, TIMBER);
      tip = y;
    }
    const crown = tip + away;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > (dy === 0 ? 3 : 2)) continue;
        const x = tree.x + dx;
        const y = crown + away * dy;
        if (get(x, y) === AIR) set(x, y, CANOPY);
      }
    }
  }

  function tickTrees(dt) {
    for (let i = state.trees.length - 1; i >= 0; i -= 1) {
      const tree = state.trees[i];
      if (!inside(tree.x, tree.y) || get(tree.x, tree.y) !== SPROUT) {
        state.trees.splice(i, 1);
        continue;
      }
      tree.t += dt;
      if (tree.t < GROW_TIME) continue;
      growTree(tree);
      state.trees.splice(i, 1);
    }
  }

  /**
   * The twist in the blocks: each loose cell with an empty neighbour on gravity's side slides one
   * cell that way. Returns how many moved.
   */
  function settle(dt, dir) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    const from = dir > 0 ? height - 2 : 1;
    const stop = dir > 0 ? -1 : height;
    for (let y = from; y !== stop; y -= dir) {
      for (let x = 0; x < width; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const ty = y + dir;
        if (get(x, ty) !== AIR) continue;
        set(x, ty, id);
        set(x, y, AIR);
        fell += 1;
      }
    }
    return fell;
  }

  /** The topmost solid row of a column, or the world's bottom row. */
  function topAt(x) {
    for (let y = 0; y < height; y += 1) if (solid(x, y)) return y;
    return height - 1;
  }

  /** The bottommost solid row of a column, or the world's top row. */
  function bottomAt(x) {
    for (let y = height - 1; y >= 0; y -= 1) if (solid(x, y)) return y;
    return 0;
  }

  generate();
  return {
    state, width, height, get, set, solid, hot, inside, dig, place, plant, settle, tickTrees,
    topAt, bottomAt, generate,
  };
}
