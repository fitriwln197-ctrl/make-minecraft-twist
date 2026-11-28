// Skyfall Quarry's tuning table: screen, world shape, block kinds, the digger's body and every
// timing the rules use. Lengths are tiles, times are seconds; nothing here touches the DOM.

export const STEP = 1 / 60;
export const VIEW = { width: 1200, height: 700 };
export const TILE = 30;

/** The quarry hangs low; the sky island floats overhead, its flat belly around `skyUnderside`. */
export const WORLD = {
  width: 120,
  height: 80,
  surface: 38,
  skyTop: 4,
  skyUnderside: 19,
  skyLeft: 6,
  skyRight: 114,
};

export const GEMS_TOTAL = 6;
export const GEMS_DEEP = 3;
export const GEMS_SKY = 3;

export const AIR = 0;
export const TURF = 1;
export const SOIL = 2;
export const GRANITE = 3;
export const TIMBER = 4;
export const CANOPY = 5;
export const DUST = 6;
export const CLOUDSTONE = 7;
export const SKYROCK = 8;
export const EMBERGEM = 9;
export const FROSTGEM = 10;
export const VOIDROCK = 11;
export const SPROUT = 12;
export const CINDER = 13;

/**
 * What each block id does. `solid` stops the digger, `loose` is pulled loose whenever gravity's
 * neighbour cell is empty, `gem` counts toward the six, `hot` burns on contact.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, loose: false, gem: false, hot: false, tint: '#000000' },
  { name: 'Turf', solid: true, loose: false, gem: false, hot: false, tint: '#5f9b4c' },
  { name: 'Soil', solid: true, loose: false, gem: false, hot: false, tint: '#7d5433' },
  { name: 'Granite', solid: true, loose: false, gem: false, hot: false, tint: '#767d89' },
  { name: 'Timber', solid: true, loose: false, gem: false, hot: false, tint: '#6d4a2b' },
  { name: 'Canopy', solid: true, loose: false, gem: false, hot: false, tint: '#3f7d44' },
  { name: 'Dust', solid: true, loose: true, gem: false, hot: false, tint: '#d8c884' },
  { name: 'Cloudstone', solid: true, loose: false, gem: false, hot: false, tint: '#e6eefb' },
  { name: 'Skyrock', solid: true, loose: false, gem: false, hot: false, tint: '#8fa2bd' },
  { name: 'Embergem', solid: true, loose: false, gem: true, hot: false, tint: '#ff9a3c' },
  { name: 'Frostgem', solid: true, loose: false, gem: true, hot: false, tint: '#63e8ff' },
  { name: 'Voidrock', solid: true, loose: false, gem: false, hot: false, tint: '#22242c' },
  { name: 'Sprout', solid: false, loose: false, gem: false, hot: false, tint: '#7fd06a' },
  { name: 'Cinder', solid: false, loose: false, gem: false, hot: true, tint: '#ff6a3d' },
];

/** Keys 1 to 7: carried blocks in hotbar order. */
export const HOTBAR = [SOIL, GRANITE, DUST, TIMBER, CANOPY, CLOUDSTONE, SKYROCK];
export const START_STOCK = 40;

export const PLAYER = {
  width: 0.74,
  height: 1.66,
  speed: 7.6,
  jump: 13.2,
  gravity: 32,
  reach: 5.8,
  maxHp: 3,
};

export const FALL_EVERY = 0.09;
export const GROW_TIME = 2.5;
export const DIG_EVERY = 0.17;
export const PLACE_EVERY = 0.19;
export const HURT_EVERY = 1.4;

export const CAMERA_LEAD = 0.16;
export const CAMERA_FOLLOW = 6.5;
export const CAMERA_LEAN = 7;

export const BEST_KEY = 'skyfall-quarry-best-time';
