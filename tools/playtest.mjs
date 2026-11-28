// Development tool: a real-input smoke test of Skyfall Quarry in headless Chrome (no packages).
// It presses keys and clicks the canvas through the DevTools Protocol, then reads the game state
// back from the page.   node tools/playtest.mjs
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_BIN ?? '/opt/meta-chromium/chrome';
const URL_PAGE = 'http://127.0.0.1:8080/index.html?seed=99';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const policy = 'hatch-webgl-allowed-domains-v1\nexample.com\n';
const policyPath = join(tmpdir(), 'skyfall-playtest-policy.txt');
writeFileSync(policyPath, policy);
const policySha = createHash('sha256').update(policy).digest('hex');

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,700',
  '--remote-debugging-port=9223',
  '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn',
  '--ip-address-space-overrides=127.0.0.1:8080=public',
  `--user-data-dir=${join(tmpdir(), 'skyfall-playtest-profile')}`,
  `--hatch-webgl-allowed-domains-file=${policyPath}`,
  `--hatch-webgl-allowed-domains-sha256=${policySha}`,
  URL_PAGE,
], { stdio: 'ignore' });

async function endpoint() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch('http://127.0.0.1:9223/json/version');
      if (response.ok) return (await response.json()).webSocketDebuggerUrl;
    } catch {
      // wait
    }
    await sleep(100);
  }
  throw new Error('no debugging endpoint');
}

const failures = [];
function check(name, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(name);
}

try {
  const ws = new WebSocket(await endpoint());
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  let sessionId = null;
  const errors = [];
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
  });
  const send = (method, params = {}) => {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const key = async (code, keyName, keyCode) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  };
  const mouse = async (type, x, y, button = 'none', buttons = 0) => {
    await send('Input.dispatchMouseEvent', {
      type, x, y, button, buttons, clickCount: type === 'mousePressed' ? 1 : 0,
      pointerType: 'mouse',
    });
  };

  let targetId = null;
  for (let i = 0; i < 60 && !targetId; i += 1) {
    try {
      const list = await (await fetch('http://127.0.0.1:9223/json/list')).json();
      targetId = list.find((entry) => entry.type === 'page')?.id ?? null;
    } catch {
      // wait
    }
    if (!targetId) await sleep(100);
  }
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 700, deviceScaleFactor: 1, mobile: false });

  for (let i = 0; i < 80; i += 1) {
    if (await evaluate('typeof window.__skyfall')) break;
    await sleep(100);
  }
  await sleep(400);
  check('game boots', (await evaluate('typeof window.__skyfall')) === 'object');
  check('title mode', (await evaluate('window.__skyfall.run.mode')) === 'title');

  await key('Space', ' ', 32);
  await sleep(400);
  check('space starts a run', (await evaluate('window.__skyfall.run.mode')) === 'play');
  const started = await evaluate('({ x: __skyfall.player.body.x, time: __skyfall.run.time, hp: __skyfall.run.hp })');
  check('clock runs', started.time > 0.1, `t=${started.time.toFixed(2)}`);
  check('three hearts', started.hp === 3);

  await key('KeyD', 'd', 68);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  await sleep(500);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68, nativeVirtualKeyCode: 68 });
  const walked = await evaluate('__skyfall.player.body.x');
  check('D walks right', walked > started.x + 1, `dx=${(walked - started.x).toFixed(2)}`);

  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87 });
  await sleep(120);
  const jumping = await evaluate('__skyfall.player.body.vy');
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87, nativeVirtualKeyCode: 87 });
  check('W jumps', jumping < -1, `vy=${jumping.toFixed(2)}`);
  await sleep(700);

  await key('KeyG', 'g', 71);
  await sleep(200);
  check('G flips gravity', (await evaluate('__skyfall.gravity')) === -1);
  const lowY = await evaluate('__skyfall.player.body.y');
  await sleep(700);
  const highY = await evaluate('__skyfall.player.body.y');
  check('everything falls up', highY < lowY - 1, `dy=${(highY - lowY).toFixed(2)}`);
  await key('KeyG', 'g', 71);
  await sleep(1500);
  check('G flips back', (await evaluate('__skyfall.gravity')) === 1);
  console.log('      landed at', JSON.stringify(await evaluate('(() => { const g = __skyfall, b = g.player.body; return { x: b.x, y: b.y, onGround: b.onGround, ground: g.world.state.surface[Math.floor(b.x)], gravity: g.gravity }; })()')));

  // Aim at a solid block in reach, click to mine it.
  const target = await evaluate(`(() => {
    const g = window.__skyfall, b = g.player.body;
    for (let dy = -1; dy <= 2; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
      const cx = Math.floor(b.x) + dx, cy = Math.floor(b.y) + dy;
      if (g.world.solid(cx, cy) && !g.player.overlaps(cx, cy) && g.player.reaches(cx, cy)) {
        return { cx, cy, sx: (cx + 0.5) * 30 - g.camera.x, sy: (cy + 0.5) * 30 - g.camera.y, dug: g.run.dug };
      }
    }
    return null;
  })()`);
  check('found a block to mine', Boolean(target));
  if (target) {
    await mouse('mouseMoved', target.sx, target.sy);
    await mouse('mousePressed', target.sx, target.sy, 'left', 1);
    await sleep(350);
    await mouse('mouseReleased', target.sx, target.sy, 'left', 0);
    const after = await evaluate(`({ dug: __skyfall.run.dug, block: __skyfall.world.get(${target.cx}, ${target.cy}) })`);
    check('click mines a block', after.dug > target.dug, `dug ${target.dug} -> ${after.dug}`);
    check('mined cell is now air', after.block === 0);
  }

  // Pick soil and build on the turf in front of the digger.
  const build = await evaluate(`(() => {
    const g = window.__skyfall, b = g.player.body, base = Math.floor(b.x);
    const columns = [1, 2, 3, 4, -1, -2, -3, -4];
    for (const dx of columns) {
      const cx = base + dx, cy = g.world.state.surface[cx] - 1;
      if (g.world.get(cx, cy) === 0 && g.world.solid(cx, cy + 1)
        && g.player.reaches(cx, cy) && !g.player.overlaps(cx, cy)) {
        return { cx, cy, sx: (cx + 0.5) * 30 - g.camera.x, sy: (cy + 0.5) * 30 - g.camera.y, placed: g.run.placed };
      }
    }
    return null;
  })()`);
  check('found a cell to build in', Boolean(build));
  if (build) {
    await key('Digit1', '1', 49);
    await mouse('mouseMoved', build.sx, build.sy);
    await mouse('mousePressed', build.sx, build.sy, 'right', 2);
    await sleep(300);
    await mouse('mouseReleased', build.sx, build.sy, 'right', 0);
    const after = await evaluate(`({ placed: __skyfall.run.placed, block: __skyfall.world.get(${build.cx}, ${build.cy}) })`);
    check('right click builds', after.placed > build.placed, `placed ${build.placed} -> ${after.placed}`);
    check('built block is soil', after.block === 2);
  }

  // Plant a seed on a free cell over solid ground and let it grow.
  const seed = await evaluate(`(() => {
    const g = window.__skyfall, b = g.player.body, base = Math.floor(b.x);
    const columns = [1, 2, 3, 4, -1, -2, -3, -4];
    for (const dx of columns) {
      const cx = base + dx, cy = g.world.state.surface[cx] - 1;
      if (g.world.get(cx, cy) === 0 && g.world.solid(cx, cy + 1)
        && g.player.reaches(cx, cy) && !g.player.overlaps(cx, cy)) {
        return { cx, cy, sx: (cx + 0.5) * 30 - g.camera.x, sy: (cy + 0.5) * 30 - g.camera.y, planted: g.run.planted };
      }
    }
    return null;
  })()`);
  check('found a spot for a seed', Boolean(seed));
  if (seed) {
    await mouse('mouseMoved', seed.sx, seed.sy);
    await key('KeyP', 'p', 80);
    await sleep(250);
    const planted = await evaluate('__skyfall.run.planted');
    check('P plants a seed', planted > seed.planted, `planted ${seed.planted} -> ${planted}`);
    await sleep(3200);
    const grown = await evaluate(`({ block: __skyfall.world.get(${seed.cx}, ${seed.cy}), trees: __skyfall.run.planted })`);
    check('seed grows into timber', grown.block === 4, `block=${grown.block}`);
  }

  await key('Escape', 'Escape', 27);
  await sleep(200);
  check('Escape pauses', (await evaluate('__skyfall.run.mode')) === 'paused');
  await key('Escape', 'Escape', 27);
  await sleep(200);
  check('Escape resumes', (await evaluate('__skyfall.run.mode')) === 'play');

  // The cinder-vent failure, then the restart from the fall card.
  await evaluate('(() => { const g = __skyfall; for (let i = 0; i < 3; i += 1) { g.run.hurtClock = 0; g.hurt(); } })()');
  await sleep(200);
  check('three vent hits end the run', (await evaluate('__skyfall.run.mode')) === 'lost');
  check('hearts empty on the fall card', (await evaluate('__skyfall.run.hp')) === 0);
  await key('Space', ' ', 32);
  await sleep(400);
  const restarted = await evaluate('({ mode: __skyfall.run.mode, hp: __skyfall.run.hp, gems: __skyfall.run.gems })');
  check('space restarts after a fall', restarted.mode === 'play', JSON.stringify(restarted));
  check('restart restores three hearts', restarted.hp === 3);
  check('restart resets the gems', restarted.gems === 0);

  check('no browser exceptions', errors.length === 0, errors.join(' | ').slice(0, 300));

  ws.close();
} finally {
  chrome.kill('SIGKILL');
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed: ${failures.join(', ')}`);
  process.exitCode = 1;
} else {
  console.log('\nAll play checks passed.');
}
