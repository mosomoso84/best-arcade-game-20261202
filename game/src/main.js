// The boot and the loop: parse the URL, wire input/audio/world/HUD together, and
// run one fixed-step game. Two entry paths, exactly one at a time:
//   runGame() — a person plays: title → play → game over → restart on Space.
//   runShot() — a headless browser stages one screenshot scene, then sets
//               window.__shotReady so the screenshot tool knows to capture.
import {
  VIEW_W, VIEW_H, STEP, BEST_KEY, COLORS,
} from './config.js';
import { createRandom } from './random.js';
import { createInput, ACTION_CONFIRM } from './input.js';
import { createAudio } from './audio.js';
import { createStarfield } from './starfield.js';
import { createWorld, EVENT_SHOT, EVENT_KILL, EVENT_BOSS_KILL, EVENT_PICKUP, EVENT_HIT, EVENT_WAVE_START, EVENT_WAVE_CLEAR, EVENT_GAME_OVER } from './world.js';
import { drawPlayHud, drawWaveBanner, drawTitleScreen, drawGameOverScreen } from './hud.js';
import { SHOT_SCRIPTS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? (Date.now() & 0x7fffffff));
const shotName = params.get('shot');

const random = createRandom(seed);
const world = createWorld(random);
const starfield = createStarfield(createRandom(seed ^ 0x51ab));
const audio = createAudio();
window.__game = { world, audio, seed };

function announce(text) {
  statusLine.textContent = text;
}

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function storeBest(score) {
  try {
    if (score > loadBest()) localStorage.setItem(BEST_KEY, String(score));
  } catch {
    /* private mode: the run's best just lives in memory */
  }
}

const game = {
  screen: 'title', // title | play | over
  best: loadBest(),
  time: 0,
};

// Read-only hooks for the playtest driver (tools/capture.mjs): where everything is.
window.__enemies = () => world.getEnemies();
window.__playerPos = () => ({ x: world.player.x, y: world.player.y });

// One place decides what a frame of world events sounds and says like.
function reactTo(events) {
  if (events & EVENT_SHOT) audio.shoot();
  if (events & EVENT_KILL) audio.explode();
  if (events & EVENT_BOSS_KILL) audio.bigExplode();
  if (events & EVENT_PICKUP) audio.pickup(world.state.combo);
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_WAVE_START) {
    audio.waveStart(world.state.wave);
    announce(`Wave ${world.state.wave}`);
  }
  if (events & EVENT_WAVE_CLEAR) announce(`Wave ${world.state.wave} cleared`);
  if (events & EVENT_GAME_OVER) {
    audio.gameOver();
    game.screen = 'over';
    game.best = Math.max(game.best, world.state.score);
    storeBest(world.state.score);
    announce(`Game over. Final score ${world.state.score} reached on wave ${world.state.wave}.`);
  }
}

function launchRun() {
  world.reset();
  game.screen = 'play';
  audio.unlock();
  announce('Wave 1 begins. Arrows or WASD fly, Space fires.');
}

function drawScene() {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  starfield.update(STEP);
  starfield.draw(ctx, game.time);

  if (game.screen === 'title') {
    drawTitleScreen(ctx, game.best, game.time);
    return;
  }
  world.draw(ctx);
  drawPlayHud(ctx, { ...world.state, best: game.best });
  if (world.state.phase === 'banner') {
    drawWaveBanner(ctx, world.state.wave, world.state.phaseTime / 1.8);
  }
  if (game.screen === 'over') {
    drawGameOverScreen(ctx, { ...world.state, best: game.best }, game.time);
  }
}

function runGame() {
  const input = createInput(canvas);
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    game.time += elapsed;

    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (game.screen === 'title' || game.screen === 'over') launchRun();
    }

    while (acc >= STEP) {
      acc -= STEP;
      if (game.screen === 'play') {
        const events = world.step(STEP, { dir: input.direction(), firing: input.firing() });
        reactTo(events);
      }
    }

    drawScene();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** Headless: steer a seeded run through a composed scene, paint it, flag ready. */
function runShot() {
  const script = SHOT_SCRIPTS[shotName];
  if (!script) throw new Error(`unknown shot "${shotName}"`);
  game.screen = 'play'; // staged scenes are the play screen, never the title card
  world.setStageInvulnerable(script.invulnerable === true);
  world.reset();

  let painted = 0;
  let simTime = 0;

  function frame() {
    game.time += STEP;
    if (!window.__shotReady) {
      // Fast-forward the simulation to the composed moment, one fixed step at a time.
      while (!window.__shotReady && simTime < script.maxTime) {
        simTime += STEP;
        const ctl = script.input(simTime);
        if (script.plan) script.plan(simTime, world);
        const events = world.step(STEP, { dir: ctl.dir, firing: ctl.firing });
        if (events & EVENT_GAME_OVER) game.screen = 'over';
        if (script.ready(simTime, world)) window.__shotReady = true;
      }
      if (!window.__shotReady) window.__shotError = `scene "${shotName}" never reached ready`;
    }
    drawScene();
    painted += 1;
    // Two real rAF paints after the ready flag: the shot tool captures a frame the
    // page itself committed, never a half-drawn one.
    if (painted >= 2) return;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shotName) runShot();
else runGame();
