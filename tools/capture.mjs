// Drives a headless Chrome over CDP to do the two things the dossier needs:
//   node tools/capture.mjs play   — actually plays the game with real key events,
//                                   steers through a wave, dies, verifies game over.
//   node tools/capture.mjs shots  — renders each scene in shots.json at 1280x720
//                                   and writes the JPEGs into screenshots/.
// Run against a local server: node serve.ts (default http://localhost:8080).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BASE_URL || 'http://localhost:8080';
const PORT = 9333;
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cdpFetch(pathname, method = 'GET') {
  const res = await fetch(`http://127.0.0.1:${PORT}${pathname}`, { method });
  return res.json();
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.next = 1;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      const p = this.pending.get(msg.id);
      if (p) {
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
        else p.resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'page threw');
    return r.result.value;
  }
}

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,720',
    '--no-first-run',
    '--no-default-browser-check',
    '--mute-audio',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i += 1) {
    try {
      await cdpFetch('/json/version');
      break;
    } catch {
      await sleep(200);
    }
  }
  const target = await cdpFetch('/json/new?about:blank', 'PUT');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  return { chrome, cdp: new Cdp(ws) };
}

async function openPage(cdp, url) {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url });
  await sleep(1200);
}

function keyEvent(type, code, key) {
  return { type, key, code, windowsVirtualKeyCode: 0, nativeVirtualKeyCode: 0 };
}

async function press(cdp, code, key) {
  await cdp.send('Input.dispatchKeyEvent', keyEvent('keyDown', code, key));
  await cdp.send('Input.dispatchKeyEvent', keyEvent('keyUp', code, key));
}

async function hold(cdp, code, key) {
  await cdp.send('Input.dispatchKeyEvent', keyEvent('keyDown', code, key));
}

async function release(cdp, code, key) {
  await cdp.send('Input.dispatchKeyEvent', keyEvent('keyUp', code, key));
}

function gameState(cdp) {
  return cdp.evaluate(`(() => {
    const g = window.__game;
    if (!g) return null;
    const s = g.world.state;
    return { phase: s.phase, wave: s.wave, score: s.score, lives: s.lives, combo: s.combo, elapsed: Math.round(s.elapsed) };
  })()`);
}

async function playtest() {
  const { chrome, cdp } = await launch();
  try {
    await openPage(cdp, `${BASE}/`);
    await press(cdp, 'Space', ' '); // launch
    console.log('launched:', JSON.stringify(await gameState(cdp)));

    // Fly up into the swarm, guns open: real key events, real wave progression.
    await hold(cdp, 'Space', ' ');
    await hold(cdp, 'ArrowUp', 'Up');
    for (let i = 0; i < 12; i += 1) {
      await sleep(1000);
      const wiggle = i % 2 ? 'ArrowRight' : 'ArrowLeft';
      await hold(cdp, wiggle, wiggle);
      await sleep(400);
      await release(cdp, wiggle, wiggle);
      const s = await gameState(cdp);
      console.log(`t=${i + 1}s`, JSON.stringify(s));
      if (s.wave >= 2 || s.phase === 'over') break;
    }

    // Steer onto the nearest threat (both axes, lead-predicted) and spend the
    // remaining lives on purpose.
    await release(cdp, 'Space', ' ');
    const KEYS = { ArrowRight: 'Right', ArrowLeft: 'Left', ArrowUp: 'Up', ArrowDown: 'Down' };
    const held = new Set();
    const setAxis = async (want, posCode, negCode) => {
      const code = want === 0 ? null : want > 0 ? posCode : negCode;
      const others = [posCode, negCode];
      for (const c of others) {
        if (c !== code && held.has(c)) {
          await release(cdp, c, KEYS[c]);
          held.delete(c);
        }
      }
      if (code && !held.has(code)) {
        await hold(cdp, code, KEYS[code]);
        held.add(code);
      }
    };
    for (let i = 0; i < 150; i += 1) {
      const target = await cdp.evaluate(`(() => {
        const g = window.__game;
        const st = g.world.state;
        const p = window.__playerPos();
        const enemies = window.__enemies();
        if (!enemies.length) return { none: true, lives: st.lives, phase: st.phase };
        let best = null, bd = 1e9;
        for (const e of enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bd) { bd = d; best = e; }
        }
        return { ex: best.x, ey: best.y, px: p.x, py: p.y, lives: st.lives, phase: st.phase };
      })()`);
      if (target.phase === 'over') break;
      if (target.none || target.phase !== 'fight') { await sleep(300); continue; }
      const dx = Math.sign((target.ex - target.px) - 0);
      const dy = Math.sign((target.ey - target.py) - 0);
      await setAxis(dx, 'ArrowRight', 'ArrowLeft');
      await setAxis(dy, 'ArrowDown', 'ArrowUp');
      await sleep(180);
      const s = await gameState(cdp);
      if (i % 10 === 0 || s.phase === 'over') console.log(`suicide i=${i}`, JSON.stringify(s));
      if (s.phase === 'over') break;
    }
    const final = await gameState(cdp);
    if (!final || final.phase !== 'over') {
      console.error('PLAYTEST FAILED: never reached game over', JSON.stringify(final));
      process.exitCode = 1;
    } else {
      console.log('PLAYTEST OK: reached game over with', JSON.stringify(final));
    }
  } finally {
    chrome.kill();
  }
}

async function shots() {
  const list = JSON.parse(readFileSync(`${ROOT}/shots.json`, 'utf8'));
  mkdirSync(`${ROOT}/screenshots`, { recursive: true });
  const { chrome, cdp } = await launch();
  try {
    for (const shot of list) {
      await openPage(cdp, `${BASE}/${shot.query}`);
      // Poll for the game's own ready flag; the page simulates until composed.
      let ready = false;
      for (let i = 0; i < 90; i += 1) {
        ready = await cdp.evaluate('Boolean(window.__shotReady)');
        const err = await cdp.evaluate('window.__shotError || null');
        if (err) throw new Error(`${shot.name}: ${err}`);
        if (ready) break;
        await sleep(500);
      }
      if (!ready) throw new Error(`${shot.name}: timed out waiting for __shotReady`);
      await sleep(300);
      const img = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
      writeFileSync(`${ROOT}/screenshots/${shot.name}`, Buffer.from(img.data, 'base64'), 'base64');
      console.log(`wrote screenshots/${shot.name} ${Math.round(img.data.length * 0.75)}KiB raw`);
    }
  } finally {
    chrome.kill();
  }
}

const mode = process.argv[2];
if (mode === 'play') await playtest();
else if (mode === 'shots') await shots();
else {
  console.error('usage: node tools/capture.mjs play|shots');
  process.exit(2);
}
