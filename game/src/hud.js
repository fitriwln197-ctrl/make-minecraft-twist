// The interface layer, painted over the world: gem pips, hearts, clock, gravity badge, hotbar,
// messages, and the title, pause, win and fall cards. Its own module so the world renderer never
// has to know about text.
import { GEMS_TOTAL, HOTBAR, PLAYER, VIEW } from './constants.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createHud(canvas, textures) {
  const g = canvas.getContext('2d');

  function text(str, x, y, size, color, align = 'left', weight = '400') {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  function panel(x, y, w, h, radius = 10, alpha = 0.55) {
    g.fillStyle = `rgba(6,10,18,${alpha})`;
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fill();
  }

  function diamond(cx, cy, size) {
    g.beginPath();
    g.moveTo(cx, cy - size);
    g.lineTo(cx + size, cy);
    g.lineTo(cx, cy + size);
    g.lineTo(cx - size, cy);
    g.closePath();
  }

  function gemPips(game, x, y) {
    for (let i = 0; i < GEMS_TOTAL; i += 1) {
      const cx = x + i * 21;
      const deep = i < 3;
      const got = deep ? i < game.run.deep : i - 3 < game.run.sky;
      diamond(cx, y, 7);
      g.lineWidth = 2;
      g.strokeStyle = got ? (deep ? '#ffb066' : '#8ff0ff') : 'rgba(255,255,255,0.26)';
      g.stroke();
      if (got) {
        g.fillStyle = deep ? '#ff9a3c' : '#63e8ff';
        g.fill();
      }
    }
  }

  function hearts(game, x, y) {
    for (let i = 0; i < PLAYER.maxHp; i += 1) {
      const cx = x + i * 22;
      g.save();
      g.translate(cx, y);
      g.beginPath();
      g.moveTo(0, 5);
      g.bezierCurveTo(-9, -3, -8, -9, -4, -9);
      g.bezierCurveTo(-1, -9, 0, -6, 0, -5);
      g.bezierCurveTo(0, -6, 1, -9, 4, -9);
      g.bezierCurveTo(8, -9, 9, -3, 0, 5);
      g.closePath();
      if (i < game.run.hp) {
        g.fillStyle = '#ff7a63';
        g.fill();
        g.strokeStyle = 'rgba(255,220,200,0.7)';
      } else {
        g.strokeStyle = 'rgba(255,150,130,0.35)';
        g.lineWidth = 1.5;
      }
      g.stroke();
      g.restore();
    }
  }

  function drawStatus(game) {
    panel(18, 16, 286, 78);
    gemPips(game, 40, 40);
    text(`${game.run.gems} / ${GEMS_TOTAL} gems`, 40, 73, 15, '#e5eef9', 'left', '600');
    hearts(game, 178, 46);
    text(formatTime(game.run.time), 290, 44, 25, '#ffffff', 'right', '700');
    text('RUN TIME', 290, 63, 10, 'rgba(220,235,255,0.55)', 'right', '600');

    const up = game.gravity < 0;
    panel(VIEW.width - 224, 16, 206, 58, 10, 0.6);
    text(up ? 'GRAVITY ▲' : 'GRAVITY ▼', VIEW.width - 208, 44, 18, up ? '#9fe9ff' : '#ffd08a', 'left', '700');
    text(up ? 'everything falls up' : 'everything falls down', VIEW.width - 208, 63, 12, 'rgba(235,244,255,0.75)');
  }

  function drawHotbar(game) {
    const size = 58;
    const gap = 6;
    const total = HOTBAR.length * size + (HOTBAR.length - 1) * gap;
    const startX = (VIEW.width - total) / 2;
    const y = VIEW.height - size - 20;
    HOTBAR.forEach((id, i) => {
      const x = startX + i * (size + gap);
      const active = i === game.run.slot;
      const lift = active ? 6 : 0;
      g.fillStyle = active ? 'rgba(44,78,104,0.94)' : 'rgba(10,16,26,0.74)';
      g.beginPath();
      g.roundRect(x, y - lift, size, size, 8);
      g.fill();
      g.lineWidth = active ? 3 : 2;
      g.strokeStyle = active ? '#ffc46b' : 'rgba(180,205,235,0.32)';
      g.stroke();
      const tex = textures.get(id);
      if (tex) g.drawImage(tex, x + 11, y - lift + 8, 36, 36);
      const stock = game.stockOf(id);
      text(String(stock), x + size - 7, y - lift + size - 6, 13, stock > 0 ? '#ffffff' : '#ff9a8a', 'right', '700');
      text(String(i + 1), x + 6, y - lift + 15, 12, 'rgba(220,235,255,0.6)', 'left', '600');
    });
    panel(VIEW.width / 2 - 318, y - 42, 636, 24, 8, 0.5);
    text('LEFT CLICK mine  ·  RIGHT CLICK build  ·  1-7 pick  ·  G flip  ·  P plant  ·  ESC pause',
      VIEW.width / 2, y - 26, 13, 'rgba(226,238,255,0.8)', 'center');
  }

  function drawMessage(game) {
    if (game.run.messageTime <= 0) return;
    const alpha = Math.min(1, game.run.messageTime * 2);
    g.save();
    g.globalAlpha = alpha;
    g.font = `600 20px ${FONT}`;
    const width = g.measureText(game.run.message).width;
    panel(VIEW.width / 2 - width / 2 - 18, 100, width + 36, 40, 10, 0.68);
    text(game.run.message, VIEW.width / 2, 127, 20, '#f3f8ff', 'center', '600');
    g.restore();
  }

  function overlay(alpha = 0.78) {
    const shade = g.createLinearGradient(0, 0, 0, VIEW.height);
    shade.addColorStop(0, `rgba(4,7,14,${alpha})`);
    shade.addColorStop(0.5, `rgba(6,12,22,${alpha * 0.9})`);
    shade.addColorStop(1, `rgba(3,6,12,${alpha})`);
    g.fillStyle = shade;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(game, best) {
    overlay(0.84);
    const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 520);
    g.globalAlpha = pulse * 0.5;
    const glow = g.createRadialGradient(VIEW.width / 2, 195, 10, VIEW.width / 2, 195, 420);
    glow.addColorStop(0, 'rgba(120,220,255,0.5)');
    glow.addColorStop(1, 'rgba(120,220,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, VIEW.width, 450);
    g.globalAlpha = 1;

    text('SKYFALL', VIEW.width / 2, 160, 92, '#ffe0a8', 'center', '800');
    text('QUARRY', VIEW.width / 2, 246, 92, '#9fe9ff', 'center', '800');
    text('a block world that falls both ways', VIEW.width / 2, 290, 22, 'rgba(226,240,255,0.86)', 'center');

    const lines = [
      ['A / D or arrows', 'walk'],
      ['W or Space', 'jump against gravity'],
      ['Left click', 'mine the block you point at'],
      ['Right click', 'build with the block in hand'],
      ['1 – 7', 'soil, granite, dust, timber, canopy, cloudstone, skyrock'],
      ['G', 'flip gravity, and fall up to the sky island'],
      ['P', 'plant a seed that grows into a tree'],
    ];
    lines.forEach(([key, what], i) => {
      const y = 362 + i * 29;
      text(key, VIEW.width / 2 - 26, y, 15, '#ffd08a', 'right', '700');
      text(what, VIEW.width / 2 + 6, y, 15, 'rgba(226,240,255,0.92)', 'left');
    });

    text('Six gems: three embergems deep in the granite, three frostgems in the upside-down sky island.',
      VIEW.width / 2, 588, 15, 'rgba(200,222,246,0.82)', 'center');
    text('Cinder vents glow in the deep — three hearts, and the vents take them.',
      VIEW.width / 2, 611, 14, 'rgba(255,170,140,0.8)', 'center');
    const blink = 0.55 + 0.45 * Math.sin(performance.now() / 380);
    g.globalAlpha = blink;
    text('CLICK OR PRESS SPACE TO DIG IN', VIEW.width / 2, 652, 20, '#ffffff', 'center', '700');
    g.globalAlpha = 1;
    if (best > 0) text(`best run ${formatTime(best)}`, VIEW.width / 2, 680, 13, 'rgba(200,222,246,0.6)', 'center');
  }

  function statRows(game, startY) {
    const stats = [
      ['TIME', formatTime(game.run.time)],
      ['GEMS', `${game.run.gems} / ${GEMS_TOTAL}`],
      ['BLOCKS MINED', String(game.run.dug)],
      ['BLOCKS BUILT', String(game.run.placed)],
      ['GRAVITY FLIPS', String(game.run.flips)],
      ['TREES GROWN', String(game.run.planted)],
    ];
    stats.forEach(([label, value], i) => {
      const y = startY + i * 32;
      text(label, VIEW.width / 2 - 26, y, 14, 'rgba(190,216,244,0.72)', 'right', '600');
      text(value, VIEW.width / 2 + 26, y, 18, '#ffffff', 'left', '700');
    });
  }

  function drawWon(game, best) {
    overlay(0.76);
    text('ALL SIX GEMS', VIEW.width / 2, 176, 68, '#ffe0a8', 'center', '800');
    text('the quarry and the sky island are yours', VIEW.width / 2, 218, 19, 'rgba(220,238,255,0.86)', 'center');
    gemPips(game, VIEW.width / 2 - 52, 262);
    statRows(game, 322);
    if (best > 0) text(`best run ${formatTime(best)}`, VIEW.width / 2, 552, 14, 'rgba(190,216,244,0.7)', 'center');
    text('PRESS SPACE TO FALL IN AGAIN', VIEW.width / 2, 610, 19, '#ffffff', 'center', '700');
    g.fillStyle = '#63e8ff';
    g.fillRect(0, VIEW.height - 6, VIEW.width, 6);
    g.fillStyle = '#ff9a3c';
    g.fillRect(0, VIEW.height - 12, VIEW.width, 6);
  }

  function drawLost(game, best) {
    overlay(0.8);
    const glow = g.createRadialGradient(VIEW.width / 2, 190, 10, VIEW.width / 2, 190, 360);
    glow.addColorStop(0, 'rgba(255,90,50,0.28)');
    glow.addColorStop(1, 'rgba(255,90,50,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, VIEW.width, 420);
    text('THE VENTS GOT YOU', VIEW.width / 2, 186, 62, '#ff9a6a', 'center', '800');
    text('three hearts gone — the quarry keeps its gems this run', VIEW.width / 2, 228, 19, 'rgba(255,220,210,0.86)', 'center');
    statRows(game, 300);
    if (best > 0) text(`best full run ${formatTime(best)}`, VIEW.width / 2, 538, 14, 'rgba(200,222,246,0.7)', 'center');
    text('PRESS SPACE TO TRY AGAIN', VIEW.width / 2, 596, 19, '#ffffff', 'center', '700');
  }

  function drawPaused(game) {
    overlay(0.62);
    text('PAUSED', VIEW.width / 2, 312, 60, '#ffffff', 'center', '800');
    text('press Escape to keep digging', VIEW.width / 2, 364, 20, 'rgba(220,238,255,0.85)', 'center');
    text(`${game.run.gems} of ${GEMS_TOTAL} gems · ${formatTime(game.run.time)}`, VIEW.width / 2, 420, 18, '#ffd08a', 'center', '600');
  }

  /** Paint the interface for the game's current mode. */
  function draw(game, best) {
    if (game.run.mode === MODE_PLAY) {
      drawStatus(game);
      drawHotbar(game);
      drawMessage(game);
    } else if (game.run.mode === MODE_TITLE) {
      drawTitle(game, best);
    } else if (game.run.mode === MODE_PAUSED) {
      drawStatus(game);
      drawHotbar(game);
      drawPaused(game);
    } else if (game.run.mode === MODE_WON) {
      drawWon(game, best);
    } else if (game.run.mode === MODE_LOST) {
      drawLost(game, best);
    }
  }

  return { draw };
}
