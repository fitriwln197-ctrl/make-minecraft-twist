// The digger's body: a small box that walks, jumps and falls through the grid, stopped by solid
// cells on each axis in turn. Gravity's sign is the trick: +1 is down, -1 is up, and every landing
// and ceiling bump is resolved once for both directions.
import { PLAYER } from './constants.js';

export function createPlayer(world) {
  const body = {
    x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, dir: 1, walk: 0, land: 0,
  };

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** Stand on the quarry's turf at column `x`; with dir -1, hang from the sky island's belly. */
  function spawn(x, dir) {
    body.dir = dir;
    body.x = x + 0.5 - PLAYER.width / 2;
    if (dir > 0) {
      body.y = world.state.surface[x] - PLAYER.height - 0.01;
    } else {
      const underside = world.state.skyBottom[x] >= 0 ? world.state.skyBottom[x] : world.bottomAt(x);
      body.y = underside + 1.01;
    }
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.walk = 0;
    body.land = 0;
  }

  /** Drop the body at an exact cell, used by the staged scenes. */
  function placeAt(x, y, dir) {
    body.dir = dir;
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = y;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.land = 0;
  }

  /** Advance one step with `move` in [-1, 1] and `jump` held. */
  function update(dt, move, jump) {
    const dir = body.dir;
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    if (jump && body.onGround) {
      body.vy = -dir * PLAYER.jump;
      body.onGround = false;
    }
    body.vy += dir * PLAYER.gravity * dt;
    body.vy = Math.max(-36, Math.min(36, body.vy));
    body.walk += Math.abs(body.vx) * dt * (body.onGround ? 1 : 0.3);
    body.land = Math.max(0, body.land - dt * 3);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    const wasGround = body.onGround;
    body.onGround = false;
    if (!blocked(body.x, ny)) {
      body.y = ny;
    } else if (body.vy * dir > 0) {
      // Travelling gravity's way: this is a landing.
      body.y = dir > 0
        ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001
        : Math.floor(ny) + 1 + 0.001;
      body.onGround = true;
      if (!wasGround) body.land = Math.min(1, Math.abs(body.vy) / 20);
      body.vy = 0;
    } else {
      // Travelling against gravity: this is a ceiling.
      body.y = dir > 0
        ? Math.floor(ny) + 1 + 0.001
        : Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) {
      // A loose block slid into the digger: ease it out the way gravity points.
      for (let tries = 0; tries < 8 && blocked(body.x, body.y); tries += 1) body.y += dir * 0.12;
    }
  }

  /** Whether a cell is inside the digger's reach, measured to its middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the body (never place a block into yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width
      && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, placeAt, update, blocked, reaches, overlaps };
}
