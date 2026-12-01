// The world: one fixed step of the whole simulation — wave scheduling, spawning,
// all motion, all collisions, score, combo, lives and the phase machine
// (banner → fight → clear → banner, dying, over). Subsystems below it hold state;
// this file is the only place that decides what hit what.
import {
  PLAYER_LIVES, COMBO_MAX, COMBO_DECAY_TIME, ORB_BASE_VALUE,
  WAVE_INTRO_TIME, DEATH_PAUSE_TIME, COLORS,
} from './config.js';
import { waveSchedule } from './waves.js';
import { createPlayer } from './player.js';
import { createBullets } from './bullets.js';
import { createEnemyShots } from './enemy_shots.js';
import { createEnemies } from './enemies.js';
import { createOrbs } from './orbs.js';
import { createParticles } from './particles.js';

export const EVENT_SHOT = 1;
export const EVENT_KILL = 2;
export const EVENT_BOSS_KILL = 4;
export const EVENT_PICKUP = 8;
export const EVENT_HIT = 16;
export const EVENT_WAVE_START = 32;
export const EVENT_WAVE_CLEAR = 64;
export const EVENT_GAME_OVER = 128;

export const PHASE_BANNER = 'banner';
export const PHASE_FIGHT = 'fight';
export const PHASE_CLEAR = 'clear';
export const PHASE_DYING = 'dying';
export const PHASE_OVER = 'over';

const WAVE_CLEAR_HOLD = 1.6; // beat to enjoy "+bonus" before the next banner

export function createWorld(random) {
  const player = createPlayer();
  const bullets = createBullets();
  const shots = createEnemyShots();
  const enemies = createEnemies(random);
  const orbs = createOrbs(random);
  const particles = createParticles();

  const state = {
    phase: PHASE_BANNER,
    phaseTime: 0,
    wave: 1,
    score: 0,
    combo: 1,
    comboTimer: 0,
    lives: PLAYER_LIVES,
    waveTime: 0,
    elapsed: 0,
  };

  let schedule = [];
  let scheduleIndex = 0;
  let stageInvulnerable = false; // screenshot staging only: never die mid-scene

  function reset() {
    player.reset();
    bullets.clear();
    shots.clear();
    enemies.clear();
    orbs.clear();
    particles.clear();
    state.phase = PHASE_BANNER;
    state.phaseTime = 0;
    state.wave = 1;
    state.score = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.lives = PLAYER_LIVES;
    state.waveTime = 0;
    state.elapsed = 0;
    schedule = waveSchedule(1, random);
    scheduleIndex = 0;
  }

  function beginWave(wave) {
    state.wave = wave;
    state.phase = PHASE_BANNER;
    state.phaseTime = 0;
    state.waveTime = 0;
    schedule = waveSchedule(wave, random);
    scheduleIndex = 0;
  }

  function bumpCombo() {
    state.combo = Math.min(COMBO_MAX, state.combo + 1);
    state.comboTimer = COMBO_DECAY_TIME;
  }

  function killEnemy(e, index) {
    enemies.active.splice(index, 1);
    bumpCombo();
    const value = e.score * state.combo;
    state.score += value;
    const kindColor = {
      drifter: COLORS.drifter, darter: COLORS.darter, gunner: COLORS.gunner, maelstrom: COLORS.boss,
    }[e.kind];
    particles.burst(e.x, e.y, kindColor, e.kind === 'maelstrom' ? 60 : 18, e.kind === 'maelstrom' ? 340 : 200);
    particles.scoreText(e.x, e.y - 14, `+${value}`, state.combo > 1 ? COLORS.accent : COLORS.scoreText, state.combo > 1 ? 22 : 17);
    orbs.spawnFromWreck(e.x, e.y);
    return e.kind === 'maelstrom' ? EVENT_BOSS_KILL : EVENT_KILL;
  }

  function playerWasHit() {
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.phase = PHASE_DYING;
    state.phaseTime = 0;
    particles.burst(player.state.x, player.state.y, COLORS.playerBody, 42, 280, 0.9);
    particles.impactRing(player.state.x, player.state.y, COLORS.warning);
    particles.scoreText(player.state.x, player.state.y - 34, 'HULL BREACH', COLORS.warning, 20);
    return EVENT_HIT;
  }

  /** Advance one fixed step. `input` is { dir: {dx,dy}, firing }; returns EVENT_* bits. */
  function step(dt, input) {
    let events = 0;
    state.elapsed += dt;
    state.phaseTime += dt;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // --- phase machine ---
    if (state.phase === PHASE_BANNER) {
      if (state.phaseTime >= WAVE_INTRO_TIME) {
        state.phase = PHASE_FIGHT;
        events |= EVENT_WAVE_START;
      }
    } else if (state.phase === PHASE_CLEAR) {
      if (state.phaseTime >= WAVE_CLEAR_HOLD) beginWave(state.wave + 1);
    } else if (state.phase === PHASE_DYING) {
      if (state.phaseTime >= DEATH_PAUSE_TIME) {
        if (state.lives > 0) {
          player.respawn();
          state.phase = PHASE_FIGHT;
        } else {
          state.phase = PHASE_OVER;
          events |= EVENT_GAME_OVER;
        }
      }
    }

    // --- pilot ---
    const alive = state.phase === PHASE_BANNER || state.phase === PHASE_FIGHT || state.phase === PHASE_CLEAR;
    if (state.phase !== PHASE_OVER && state.phase !== PHASE_DYING) {
      player.update(dt, input.dir);
    }
    if (alive && input.firing && player.tryFire()) {
      bullets.fire(player.state.x, player.state.y - 18);
      events |= EVENT_SHOT;
    }

    // --- spawning (fight only; the banner lets the pilot breathe first) ---
    if (state.phase === PHASE_FIGHT) {
      state.waveTime += dt;
      while (scheduleIndex < schedule.length && schedule[scheduleIndex].t <= state.waveTime) {
        enemies.spawn(schedule[scheduleIndex], state.wave);
        scheduleIndex += 1;
      }
      if (scheduleIndex >= schedule.length && enemies.active.length === 0) {
        const bonus = 125 * state.wave * Math.max(1, Math.round(state.combo / 2));
        state.score += bonus;
        particles.scoreText(640, 320, `WAVE CLEAR +${bonus}`, COLORS.orb, 30);
        state.phase = PHASE_CLEAR;
        state.phaseTime = 0;
        events |= EVENT_WAVE_CLEAR;
      }
    }

    // --- motion ---
    bullets.update(dt);
    shots.update(dt);
    enemies.update(dt, state.wave, player.state, shots);
    const collected = orbs.update(dt, player.state);
    particles.update(dt);

    // --- collisions ---
    let killEvent = 0;
    for (let i = bullets.active.length - 1; i >= 0; i -= 1) {
      const b = bullets.active[i];
      for (let j = enemies.active.length - 1; j >= 0; j -= 1) {
        const e = enemies.active[j];
        const rr = b.radius + e.radius;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        if (dx * dx + dy * dy <= rr * rr) {
          bullets.active.splice(i, 1);
          e.hp -= 1;
          particles.burst(b.x, b.y, COLORS.bullet, 4, 90, 0.25);
          if (e.hp <= 0) killEvent |= killEnemy(e, j);
          break;
        }
      }
    }
    events |= killEvent;

    for (const orb of collected) {
      const value = ORB_BASE_VALUE * state.combo;
      state.score += value;
      particles.scoreText(orb.x, orb.y, `+${value}`, COLORS.orb, 16);
      particles.burst(orb.x, orb.y, COLORS.orb, 8, 120, 0.35);
      events |= EVENT_PICKUP;
    }

    const canBeHit = (state.phase === PHASE_BANNER || state.phase === PHASE_FIGHT || state.phase === PHASE_CLEAR)
      && !stageInvulnerable && !player.isInvulnerable();
    if (canBeHit) {
      const pr = player.state.radius;
      for (let i = shots.active.length - 1; i >= 0; i -= 1) {
        const s = shots.active[i];
        const rr = pr + s.radius;
        const dx = s.x - player.state.x;
        const dy = s.y - player.state.y;
        if (dx * dx + dy * dy <= rr * rr) {
          shots.active.splice(i, 1);
          events |= playerWasHit();
          break;
        }
      }
      if (state.phase !== PHASE_DYING) {
        for (let j = enemies.active.length - 1; j >= 0; j -= 1) {
          const e = enemies.active[j];
          const rr = pr + e.radius * 0.8;
          const dx = e.x - player.state.x;
          const dy = e.y - player.state.y;
          if (dx * dx + dy * dy <= rr * rr) {
            if (e.kind !== 'maelstrom') killEnemy(e, j);
            events |= playerWasHit();
            break;
          }
        }
      }
    }

    return events;
  }

  /** Screenshot staging: no dying while a scene is composed. */
  function setStageInvulnerable(on) {
    stageInvulnerable = on;
  }

  /** Screenshot staging: end the run now, honestly — one life left, one round through. */
  function stagedDeath() {
    state.lives = 1;
    stageInvulnerable = false;
    player.state.invuln = 0;
    shots.fire(player.state.x, player.state.y - 10, 0, 300);
  }

  function draw(ctx) {
    if (state.phase !== PHASE_OVER && state.phase !== PHASE_DYING) player.draw(ctx);
    bullets.draw(ctx);
    orbs.draw(ctx);
    enemies.draw(ctx);
    shots.draw(ctx);
    particles.draw(ctx);
  }

  // Read-only views for the playtest driver (tools/capture.mjs) and staging.
  function getEnemies() {
    return enemies.active;
  }

  return { state, reset, step, draw, setStageInvulnerable, stagedDeath, getEnemies, player: player.state };
}
