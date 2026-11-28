// Each block face is painted once into a 16 by 16 canvas from its own little noise: banded turf,
// crumbly soil, veined granite, ringed timber, punched canopy, bright dust, puffed cloudstone,
// layered skyrock, two faceted gems, the dark world rim, a leafed sprout and glowing cinder.
import {
  CANOPY, CINDER, CLOUDSTONE, DUST, EMBERGEM, FROSTGEM, GRANITE, SKYROCK, SOIL, SPROUT, TIMBER,
  TURF, VOIDROCK,
} from './constants.js';

const FACE = 16;

function faceCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = FACE;
  canvas.height = FACE;
  return canvas;
}

/** A fixed little sequence for one face, so the art never shimmers between frames. */
function faceRandom(seed) {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 4294967296;
  };
}

function speckle(g, rand, colors, count) {
  for (let i = 0; i < count; i += 1) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(Math.floor(rand() * FACE), Math.floor(rand() * FACE), 1, 1);
  }
}

function paintTurf(g, rand) {
  g.fillStyle = '#7b5436';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#6a452d', '#8d6246', '#5c3a23', '#966a45'], 64);
  g.fillStyle = '#4c8f49';
  g.fillRect(0, 0, FACE, 6);
  for (let x = 0; x < FACE; x += 1) {
    const drop = 3 + Math.floor(rand() * 5);
    g.fillStyle = rand() < 0.5 ? '#62a95a' : '#3e7a3d';
    g.fillRect(x, 0, 1, drop);
  }
  g.fillStyle = '#78c06a';
  g.fillRect(0, 0, FACE, 2);
  speckle(g, rand, ['#8cd478', '#356c34'], 14);
}

function paintSoil(g, rand) {
  g.fillStyle = '#7f583b';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#6c4830', '#946a48', '#5b3b25', '#9d7551'], 74);
  for (let pebble = 0; pebble < 6; pebble += 1) {
    g.fillStyle = ['#a7805c', '#62412c'][pebble % 2];
    g.fillRect(Math.floor(rand() * 13) + 1, Math.floor(rand() * 13) + 1, 2, 2);
  }
}

function paintGranite(g, rand) {
  g.fillStyle = '#78808d';
  g.fillRect(0, 0, FACE, FACE);
  for (let plate = 0; plate < 24; plate += 1) {
    g.fillStyle = ['#717987', '#828a97', '#6a7280', '#8b93a0'][plate % 4];
    g.fillRect(Math.floor(rand() * 13), Math.floor(rand() * 13), 3, 2);
  }
  speckle(g, rand, ['#666e7c', '#8f97a4', '#a2a9b5'], 22);
  g.strokeStyle = '#59606d';
  g.lineWidth = 1;
  for (let vein = 0; vein < 3; vein += 1) {
    let x = Math.floor(rand() * FACE);
    let y = Math.floor(rand() * 6);
    g.beginPath();
    g.moveTo(x, y);
    for (let step = 0; step < 5; step += 1) {
      x += Math.floor(rand() * 3) - 1;
      y += 1;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

function paintTimber(g, rand) {
  g.fillStyle = '#6c4b2f';
  g.fillRect(0, 0, FACE, FACE);
  for (let x = 0; x < FACE; x += 1) {
    if (x % 6 === 3 || rand() < 0.18) {
      g.fillStyle = '#553a22';
      g.fillRect(x, 0, 1, FACE);
    }
  }
  g.fillStyle = '#805a38';
  g.fillRect(2, 1, 5, FACE - 2);
  g.strokeStyle = '#4a301b';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(7, 6, 2.5, 0, Math.PI * 2);
  g.stroke();
  speckle(g, rand, ['#3f2916', '#8f6741'], 12);
}

function paintCanopy(g, rand) {
  g.fillStyle = '#3d7f4a';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#4d9c58', '#336a3d', '#5cb066', '#295a33'], 92);
  for (let hole = 0; hole < 5; hole += 1) {
    g.clearRect(Math.floor(rand() * 12) + 2, Math.floor(rand() * 12) + 2, 2, 2);
  }
  g.fillStyle = 'rgba(190,255,190,0.18)';
  g.fillRect(0, 0, FACE, 1);
}

function paintDust(g, rand) {
  g.fillStyle = '#dccb8c';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#cdbb78', '#ecdc9e', '#c1ad6d', '#f2e7b4'], 88);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 0; x < FACE; x += 4) g.fillRect(x, 1, 2, 1);
}

function paintCloudstone(g, rand) {
  g.fillStyle = '#dde9f8';
  g.fillRect(0, 0, FACE, FACE);
  for (let puff = 0; puff < 6; puff += 1) {
    g.fillStyle = puff % 2 ? '#f1f6ff' : '#c6d6ec';
    g.beginPath();
    g.arc(2 + rand() * 12, 2 + rand() * 12, 2 + Math.floor(rand() * 3), 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(150,172,204,0.55)';
  g.fillRect(0, FACE - 2, FACE, 2);
}

function paintSkyrock(g, rand) {
  g.fillStyle = '#8698b4';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#7e91ad', '#a2b4cd', '#71839f', '#b2c2d8'], 76);
  for (let band = 0; band < 4; band += 1) {
    g.fillStyle = band % 2 ? 'rgba(196,215,238,0.4)' : 'rgba(90,108,134,0.5)';
    g.fillRect(0, Math.floor(rand() * FACE), FACE, 1);
  }
}

function paintGem(g, rand, deep, core, glow) {
  paintSkyrock(g, rand);
  g.save();
  g.translate(8, 8);
  g.rotate(Math.PI / 4);
  g.fillStyle = deep;
  g.fillRect(-5, -5, 10, 10);
  g.fillStyle = core;
  g.fillRect(-4, -4, 8, 8);
  g.fillStyle = glow;
  g.fillRect(-2, -2, 4, 4);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(-3, -3, 2, 2);
  g.restore();
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(2, 13, 12, 1);
}

function paintVoidrock(g, rand) {
  g.fillStyle = '#1d2029';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#2b2f3a', '#373b48', '#14161d', '#434858'], 56);
}

function paintSprout(g) {
  g.clearRect(0, 0, FACE, FACE);
  g.fillStyle = '#5b3f26';
  g.fillRect(7, 9, 2, 7);
  g.fillStyle = '#74c96a';
  g.fillRect(4, 6, 4, 2);
  g.fillRect(8, 4, 4, 2);
  g.fillStyle = '#a8ef90';
  g.fillRect(5, 5, 2, 1);
  g.fillRect(9, 3, 2, 1);
}

function paintCinder(g, rand) {
  g.fillStyle = '#a3301a';
  g.fillRect(0, 0, FACE, FACE);
  speckle(g, rand, ['#c23f1d', '#7f2213', '#e2621f', '#d94d15'], 56);
  for (let crack = 0; crack < 4; crack += 1) {
    g.strokeStyle = crack % 2 ? '#ffb347' : '#ff6a2c';
    g.lineWidth = 1;
    let x = Math.floor(rand() * FACE);
    let y = Math.floor(rand() * FACE);
    g.beginPath();
    g.moveTo(x, y);
    for (let step = 0; step < 4; step += 1) {
      x += Math.floor(rand() * 3) - 1;
      y += Math.floor(rand() * 3) - 1;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = '#ffe08a';
  g.fillRect(7, 7, 2, 2);
  g.fillStyle = '#ffd166';
  g.fillRect(2, 12, 3, 2);
  g.fillRect(11, 3, 2, 2);
}

/** Paint the atlas: block id to its 16 px canvas. */
export function paintBlockFaces() {
  const atlas = new Map();
  const paint = (id, brush) => {
    const canvas = faceCanvas();
    brush(canvas.getContext('2d'), faceRandom(id * 7919 + 31));
    atlas.set(id, canvas);
  };
  paint(TURF, paintTurf);
  paint(SOIL, paintSoil);
  paint(GRANITE, paintGranite);
  paint(TIMBER, paintTimber);
  paint(CANOPY, paintCanopy);
  paint(DUST, paintDust);
  paint(CLOUDSTONE, paintCloudstone);
  paint(SKYROCK, paintSkyrock);
  paint(EMBERGEM, (g, rand) => paintGem(g, rand, '#7a2c10', '#ff8a3a', '#ffe1ad'));
  paint(FROSTGEM, (g, rand) => paintGem(g, rand, '#106377', '#5fe4ff', '#e0feff'));
  paint(VOIDROCK, paintVoidrock);
  paint(SPROUT, paintSprout);
  paint(CINDER, paintCinder);
  return atlas;
}
