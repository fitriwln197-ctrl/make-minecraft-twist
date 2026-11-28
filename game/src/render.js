// All of the world drawing: the night sky and its far islands, drifting cloud banks, both block
// islands' faces, gem and cinder glow, broken-block particles, the digger in her brass helmet, the
// aim box and the lamplight that tightens as she goes deeper. Every pixel is procedural.
import { AIR, BLOCKS, PLAYER, TILE, VIEW, WORLD } from './constants.js';
import { paintBlockFaces } from './block-art.js';
import { createRandom } from './rng.js';
import { MODE_PLAY } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const mod = (value, span) => ((value % span) + span) % span;

function makeBackdrop(seed) {
  const rand = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: rand() * (VIEW.width + 120),
      y: rand() * (VIEW.height + 120),
      size: rand() < 0.85 ? 1 : 2,
      alpha: 0.25 + rand() * 0.7,
      phase: rand() * Math.PI * 2,
      warm: rand() < 0.22,
    });
  }
  const clouds = [];
  for (let i = 0; i < 10; i += 1) {
    clouds.push({
      x: rand() * WORLD.width * TILE,
      y: (12 + rand() * 24) * TILE,
      width: 100 + rand() * 170,
      height: 24 + rand() * 30,
      drift: 3 + rand() * 8,
      alpha: 0.05 + rand() * 0.1,
    });
  }
  const isles = [];
  for (let i = 0; i < 5; i += 1) {
    isles.push({
      x: rand() * WORLD.width * TILE,
      y: (8 + rand() * 20) * TILE,
      width: 80 + rand() * 140,
      depth: 18 + rand() * 28,
    });
  }
  return { stars, clouds, isles };
}

export function createRenderer(canvas, seed) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const textures = paintBlockFaces();
  const backdrop = makeBackdrop(seed);

  // The stone behind every dug-out cell: a dark, faintly speckled slice of bedrock.
  const caveTexture = (() => {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const p = c.getContext('2d');
    const strata = p.createLinearGradient(0, 0, 0, 96);
    strata.addColorStop(0, '#181f30');
    strata.addColorStop(1, '#0e1422');
    p.fillStyle = strata;
    p.fillRect(0, 0, 96, 96);
    const rand = createRandom(2027);
    for (let band = 0; band < 6; band += 1) {
      p.fillStyle = `rgba(96,120,158,${0.04 + rand() * 0.05})`;
      p.fillRect(0, Math.floor(rand() * 96), 96, 2);
    }
    for (let i = 0; i < 260; i += 1) {
      p.fillStyle = `rgba(150,175,210,${0.02 + rand() * 0.05})`;
      const size = rand() < 0.82 ? 2 : 4;
      p.fillRect(Math.floor(rand() * 96), Math.floor(rand() * 96), size, size);
    }
    return c;
  })();
  const cavePattern = g.createPattern(caveTexture, 'repeat');

  function drawStars(game) {
    const time = performance.now() / 1000;
    for (const star of backdrop.stars) {
      const sx = mod(star.x - game.camera.x * 0.1, VIEW.width + 120) - 60;
      const sy = mod(star.y - game.camera.y * 0.08, VIEW.height + 120) - 60;
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.6 + star.phase);
      g.globalAlpha = star.alpha * twinkle;
      g.fillStyle = star.warm ? '#ffe3bd' : '#dce8ff';
      g.fillRect(sx, sy, star.size, star.size);
    }
    g.globalAlpha = 1;
  }

  function drawMoon(game) {
    const cx = 1580 - game.camera.x * 0.3;
    const cy = 620 - game.camera.y * 0.3;
    if (cx < -300 || cx > VIEW.width + 300 || cy < -300 || cy > VIEW.height + 300) return;
    g.save();
    g.globalAlpha = 0.8;
    const halo = g.createRadialGradient(cx, cy, 30, cx, cy, 180);
    halo.addColorStop(0, 'rgba(130,180,255,0.18)');
    halo.addColorStop(1, 'rgba(130,180,255,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, 180, 0, Math.PI * 2);
    g.fill();
    const disc = g.createRadialGradient(cx - 28, cy - 30, 12, cx, cy, 96);
    disc.addColorStop(0, '#6b86b8');
    disc.addColorStop(0.65, '#33486d');
    disc.addColorStop(1, '#1a2438');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(cx, cy, 92, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(190,214,255,0.3)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(cx, cy + 12, 150, 34, -0.22, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.65;
    g.strokeStyle = 'rgba(150,190,255,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx - 18, cy - 42, 18, 0.4, 2.4);
    g.stroke();
    g.restore();
  }

  function drawFarIsles(game) {
    g.globalAlpha = 0.5;
    for (const isle of backdrop.isles) {
      const sx = mod(isle.x - game.camera.x * 0.4, WORLD.width * TILE) - 120;
      const sy = isle.y - game.camera.y * 0.3;
      if (sy < -160 || sy > VIEW.height + 160 || sx < -260 || sx > VIEW.width + 260) continue;
      g.fillStyle = '#1a2a45';
      g.beginPath();
      g.moveTo(sx - isle.width / 2, sy);
      g.lineTo(sx + isle.width / 2, sy);
      g.lineTo(sx + isle.width * 0.18, sy + isle.depth);
      g.lineTo(sx - isle.width * 0.32, sy + isle.depth * 0.6);
      g.closePath();
      g.fill();
      g.fillStyle = '#22375a';
      g.fillRect(sx - isle.width / 2, sy - 4, isle.width, 5);
    }
    g.globalAlpha = 1;
  }

  function drawCloudBanks(game) {
    const time = performance.now() / 1000;
    for (const cloud of backdrop.clouds) {
      const drift = mod(cloud.x + time * cloud.drift - game.camera.x * 0.7, WORLD.width * TILE + 400) - 200;
      const sy = cloud.y - game.camera.y * 0.7;
      if (sy < -90 || sy > VIEW.height + 90 || drift < -280 || drift > VIEW.width + 280) continue;
      g.globalAlpha = cloud.alpha;
      g.fillStyle = '#cfe2ff';
      g.beginPath();
      g.ellipse(drift, sy, cloud.width / 2, cloud.height / 2, 0, 0, Math.PI * 2);
      g.ellipse(drift - cloud.width * 0.26, sy + 6, cloud.width / 3.2, cloud.height / 2.6, 0, 0, Math.PI * 2);
      g.ellipse(drift + cloud.width * 0.3, sy + 4, cloud.width / 3.6, cloud.height / 3, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawBackground(game) {
    const surface = WORLD.surface * TILE - game.camera.y;
    const gradient = g.createLinearGradient(0, -game.camera.y, 0, Math.max(surface, 1));
    gradient.addColorStop(0, '#04060e');
    gradient.addColorStop(0.38, '#0a1424');
    gradient.addColorStop(0.68, '#152c49');
    gradient.addColorStop(0.9, '#24486f');
    gradient.addColorStop(1, '#3a678e');
    g.fillStyle = gradient;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    drawStars(game);
    drawMoon(game);
    drawFarIsles(game);
    drawCloudBanks(game);
  }

  function drawCaveBackdrop(game) {
    const x0 = Math.floor(game.camera.x / TILE);
    g.save();
    g.translate(-game.camera.x, -game.camera.y);
    g.fillStyle = cavePattern;
    for (let x = x0 - 1; x <= x0 + VIEW.width / TILE + 1; x += 1) {
      if (x < 0 || x >= WORLD.width) continue;
      const top = game.world.state.surface[x] * TILE;
      g.fillRect(x * TILE, top, TILE, WORLD.height * TILE - top);
    }
    g.restore();
  }

  function drawTiles(game) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    const columns = Math.ceil(VIEW.width / TILE) + 2;
    const rows = Math.ceil(VIEW.height / TILE) + 2;
    for (let y = y0; y <= y0 + rows; y += 1) {
      for (let x = x0; x <= x0 + columns; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        const tex = textures.get(id);
        if (tex) g.drawImage(tex, sx, sy, TILE, TILE);
        else {
          g.fillStyle = BLOCKS[id].tint;
          g.fillRect(sx, sy, TILE, TILE);
        }
        // A lit lip on exposed tops and a dark lip on exposed bottoms: solid blocks read as cubes.
        if (!world.solid(x, y - 1)) {
          g.fillStyle = 'rgba(255,255,255,0.09)';
          g.fillRect(sx, sy, TILE, 3);
        }
        if (!world.solid(x, y + 1)) {
          g.fillStyle = 'rgba(0,0,0,0.24)';
          g.fillRect(sx, sy + TILE - 3, TILE, 3);
        }
      }
    }
  }

  function drawGlow(game) {
    const time = performance.now() / 1000;
    const { camera, world } = game;
    for (const gem of world.state.gems) {
      const sx = (gem.x + 0.5) * TILE - camera.x;
      const sy = (gem.y + 0.5) * TILE - camera.y;
      if (sx < -70 || sx > VIEW.width + 70 || sy < -70 || sy > VIEW.height + 70) continue;
      const pulse = 0.55 + 0.45 * Math.sin(time * 3 + gem.x);
      const rgb = gem.kind === 'sky' ? '99,232,255' : '255,154,60';
      const glow = g.createRadialGradient(sx, sy, 2, sx, sy, 48);
      glow.addColorStop(0, `rgba(${rgb},${0.32 * pulse})`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = glow;
      g.fillRect(sx - 48, sy - 48, 96, 96);
    }
    // Cinder vents smoulder wherever they are in frame.
    for (const vent of world.state.vents) {
      const sx = (vent.x + 0.5) * TILE - camera.x;
      const sy = (vent.y + 0.5) * TILE - camera.y;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      const pulse = 0.6 + 0.4 * Math.sin(time * 2.4 + vent.y);
      const glow = g.createRadialGradient(sx, sy, 2, sx, sy, 60);
      glow.addColorStop(0, `rgba(255,110,50,${0.3 * pulse})`);
      glow.addColorStop(1, 'rgba(255,110,50,0)');
      g.fillStyle = glow;
      g.fillRect(sx - 60, sy - 60, 120, 120);
    }
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      g.globalAlpha = alpha;
      g.fillStyle = p.color;
      const size = Math.max(2, p.size * TILE);
      g.fillRect(p.x * TILE - game.camera.x, p.y * TILE - game.camera.y, size, size);
    }
    g.globalAlpha = 1;
  }

  function drawPlayer(game) {
    const body = game.player.body;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const px = body.x * TILE - game.camera.x;
    const py = body.y * TILE - game.camera.y;
    const stride = body.onGround ? Math.sin(body.walk * 9) * 3.4 : 1.4;
    g.save();
    g.translate(px + w / 2, py + h / 2);
    if (body.facing < 0) g.scale(-1, 1);
    if (game.gravity < 0) g.scale(1, -1);

    // air pack and boots
    g.fillStyle = '#245a6b';
    g.fillRect(-w / 2 - 4, -11, 6, 20);
    g.fillStyle = '#17202a';
    g.fillRect(-9, h / 2 - 9 + stride, 8, 9);
    g.fillRect(1, h / 2 - 9 - stride, 8, 9);

    // legs and suit
    g.fillStyle = '#1f5b63';
    g.fillRect(-7, 8 + stride, 6, 8);
    g.fillRect(1, 8 - stride, 6, 8);
    g.fillStyle = '#2f8790';
    g.fillRect(-9, -12, 18, 22);
    g.fillStyle = '#226a73';
    g.fillRect(-9, -2, 18, 4);
    g.fillStyle = '#f0d59a';
    g.fillRect(-4, 1, 9, 7);

    // brass helmet with a lamp and a dark visor
    g.fillStyle = '#d9c48d';
    g.beginPath();
    g.arc(0, -16, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#b39b63';
    g.fillRect(-11, -19, 22, 4);
    g.fillStyle = '#18262e';
    g.beginPath();
    g.arc(3, -15, 7, -0.95, 0.95);
    g.fill();
    g.fillStyle = '#8ff0ff';
    g.beginPath();
    g.arc(5, -16, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(4, -19, 2, 2);

    // a soft jet of light while off the ground
    if (!body.onGround) {
      const flame = 6 + Math.sin(body.walk * 14) * 2;
      g.fillStyle = 'rgba(143,240,255,0.82)';
      g.beginPath();
      g.moveTo(-4, h / 2 - 7);
      g.lineTo(4, h / 2 - 7);
      g.lineTo(0, h / 2 + flame);
      g.closePath();
      g.fill();
    }
    g.restore();

    // the helmet lamp's little halo
    const hx = px + w / 2;
    const hy = py + h / 2 - 16;
    const lamp = g.createRadialGradient(hx, hy, 2, hx, hy, 70);
    lamp.addColorStop(0, 'rgba(255,222,158,0.18)');
    lamp.addColorStop(1, 'rgba(255,222,158,0)');
    g.fillStyle = lamp;
    g.fillRect(hx - 70, hy - 70, 140, 140);
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (cell.x < 0 || cell.y < 0 || cell.x >= WORLD.width || cell.y >= WORLD.height) return;
    const reachable = game.player.reaches(cell.x, cell.y);
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    g.lineWidth = 2;
    g.strokeStyle = reachable ? 'rgba(255,255,255,0.92)' : 'rgba(255,120,120,0.5)';
    g.setLineDash(reachable ? [] : [4, 4]);
    g.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
    g.setLineDash([]);
    if (reachable) {
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
    }
  }

  /** Lamplight: the deeper the digger, the tighter and darker the world around her. */
  function drawLamplight(game) {
    const body = game.player.body;
    const px = (body.x + PLAYER.width / 2) * TILE - game.camera.x;
    const py = (body.y + PLAYER.height / 2) * TILE - game.camera.y;
    const column = Math.max(0, Math.min(WORLD.width - 1, Math.floor(body.x + PLAYER.width / 2)));
    const depth = game.gravity > 0
      ? Math.max(0, Math.floor(body.y) - game.world.state.surface[column])
      : 0;
    const dark = Math.min(0.58, 0.08 + depth * 0.022);
    const radius = Math.max(420, VIEW.height * 0.95 - depth * 6);
    const shade = g.createRadialGradient(px, py, 48, px, py, radius);
    shade.addColorStop(0, 'rgba(3,5,9,0)');
    shade.addColorStop(0.55, `rgba(3,5,9,${dark * 0.42})`);
    shade.addColorStop(1, `rgba(3,5,9,${dark})`);
    g.fillStyle = shade;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    if (depth > 3) {
      const lamp = g.createRadialGradient(px, py, 6, px, py, 250);
      lamp.addColorStop(0, 'rgba(255,205,140,0.18)');
      lamp.addColorStop(1, 'rgba(255,205,140,0)');
      g.fillStyle = lamp;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (game.run.hurtClock > 0) {
      g.fillStyle = `rgba(255,60,30,${0.18 * Math.min(1, game.run.hurtClock * 2)})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  /** Paint one frame of `game` as it stands; the HUD layer is drawn by drawHud. */
  function draw(game, mouse) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    const shakeX = (Math.random() - 0.5) * game.camera.shake * 22;
    const shakeY = (Math.random() - 0.5) * game.camera.shake * 22;

    drawBackground(game);
    drawCaveBackdrop(game);
    g.save();
    g.translate(shakeX, shakeY);
    drawTiles(game);
    drawGlow(game);
    drawParticles(game);
    drawPlayer(game);
    if (game.run.mode === MODE_PLAY) drawAim(game, mouse);
    g.restore();
    drawLamplight(game);
  }

  return { draw, textures };
}
