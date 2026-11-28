// Development tool: drives the local Chrome over the DevTools Protocol (no packages) to take the
// real screenshots listed in shots.json, waiting for each staged frame's window.__shotReady.
//   node tools/capture.mjs [baseUrl]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME_BIN ?? '/opt/meta-chromium/chrome';
const base = process.argv[2] ?? 'http://127.0.0.1:8080';
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const root = new URL('..', import.meta.url).pathname;
mkdirSync(join(root, 'screenshots'), { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// This Chromium build (Hatch/Muse) refuses to start without a WebGL domain policy; the game uses
// canvas 2D only, so a minimal valid contract for a registrable domain is enough.
const policyPath = join(tmpdir(), 'skyfall-webgl-policy.txt');
const policy = 'hatch-webgl-allowed-domains-v1\nexample.com\n';
writeFileSync(policyPath, policy);
const policySha = createHash('sha256').update(policy).digest('hex');

const firstShot = shots[0];
const firstUrl = `${base}/index.html${firstShot.query}`;

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn',
  '--ip-address-space-overrides=127.0.0.1:8080=public',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=1200,700',
  '--remote-debugging-port=9222',
  `--user-data-dir=${join(tmpdir(), 'skyfall-chrome-profile')}`,
  `--hatch-webgl-allowed-domains-file=${policyPath}`,
  `--hatch-webgl-allowed-domains-sha256=${policySha}`,
  firstUrl,
], { stdio: 'ignore' });

async function browserEndpoint() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch('http://127.0.0.1:9222/json/version');
      if (response.ok) return (await response.json()).webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    await sleep(100);
  }
  throw new Error('Chrome did not open a debugging port');
}

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.onEvent = null;
  }

  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else if (message.method && this.onEvent) {
        this.onEvent(message);
      }
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  close() {
    this.ws.close();
  }
}

try {
  const cdp = new Cdp(await browserEndpoint());
  await cdp.open();

  // Attach to the page Chrome opened itself: a browser-initiated local navigation, which the
  // browser's local-network checks allow (a fresh about:blank would be a public initiator).
  let targetId = null;
  for (let i = 0; i < 50 && !targetId; i += 1) {
    try {
      const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
      targetId = list.find((entry) => entry.type === 'page')?.id ?? null;
    } catch {
      // not ready
    }
    if (!targetId) await sleep(100);
  }
  if (!targetId) throw new Error('Chrome opened no page target');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

  const errors = [];
  cdp.onEvent = (message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      errors.push(detail.exception?.description ?? detail.text);
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
  };

  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1200, height: 700, deviceScaleFactor: 1, mobile: false,
  }, sessionId);

  for (const shot of shots) {
    const target = `${base}/index.html${shot.query.startsWith('?') ? shot.query : `?${shot.query}`}`;
    await cdp.send('Page.navigate', { url: target }, sessionId);
    let ready = false;
    for (let i = 0; i < 120; i += 1) {
      await sleep(100);
      try {
        const result = await cdp.send('Runtime.evaluate', {
          expression: 'window.__shotReady === true', returnByValue: true,
        }, sessionId);
        if (result.result.value === true) {
          ready = true;
          break;
        }
      } catch {
        // page still loading
      }
    }
    if (!ready) {
      console.error(`shot ${shot.name} never became ready`);
      for (const error of errors) console.error(`  ${error}`);
      const probe = await cdp.send('Runtime.evaluate', {
        expression: 'location.href + " | " + document.title + " | " + document.body.innerText.slice(0, 300)',
        returnByValue: true,
      }, sessionId);
      console.error(`  probe: ${probe.result.value}`);
      throw new Error(`shot ${shot.name} never became ready`);
    }
    await sleep(250);
    const capture = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 88, fromSurface: true, captureBeyondViewport: false,
    }, sessionId);
    const bytes = Buffer.from(capture.data, 'base64');
    writeFileSync(join(root, 'screenshots', shot.name), bytes);
    console.log(`${shot.name}  ${bytes.length} bytes  <- ${shot.query}`);
  }

  if (errors.length) {
    console.error('Browser errors:');
    for (const error of errors) console.error(`  ${error}`);
  } else {
    console.log('No browser errors.');
  }

  cdp.close();
} finally {
  chrome.kill('SIGKILL');
}
