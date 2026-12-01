// The pilot's skiff: position, throttle, hit cooldown and firing timer. It knows
// how it moves; what its rounds hit is world.js's business.
import {
  VIEW_W, VIEW_H,
  PLAYER_SPEED, PLAYER_HIT_RADIUS, PLAYER_FIRE_INTERVAL, PLAYER_LIVES, PLAYER_INVULN_TIME,
  COLORS,
} from './config.js';
import { drawSkiff } from './sprites.js';

export function createPlayer() {
  const state = {
    x: VIEW_W / 2,
    y: VIEW_H - 90,
    radius: PLAYER_HIT_RADIUS,
    lives: PLAYER_LIVES,
    invuln: 0,
    fireCooldown: 0,
    thrust: 0,
  };

  function reset() {
    state.x = VIEW_W / 2;
    state.y = VIEW_H - 90;
    state.lives = PLAYER_LIVES;
    state.invuln = 0;
    state.fireCooldown = 0;
    state.thrust = 0;
  }

  /** Move by the frame's input intent; a diagonal is normalised, clamped to the arena. */
  function update(dt, dir) {
    let dx = dir.dx;
    let dy = dir.dy;
    if (dx !== 0 && dy !== 0) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }
    state.x += dx * PLAYER_SPEED * dt;
    state.y += dy * PLAYER_SPEED * dt;
    state.x = Math.min(VIEW_W - 24, Math.max(24, state.x));
    state.y = Math.min(VIEW_H - 28, Math.max(70, state.y));
    state.thrust = Math.max(0, state.thrust + (dy < 0 ? 3 : -2.5) * dt);
    state.thrust = Math.min(1, state.thrust);
    if (state.invuln > 0) state.invuln -= dt;
    if (state.fireCooldown > 0) state.fireCooldown -= dt;
  }

  /** Take one trigger pull; returns true when a round actually left the guns. */
  function tryFire() {
    if (state.fireCooldown > 0) return false;
    state.fireCooldown = PLAYER_FIRE_INTERVAL;
    return true;
  }

  function respawn() {
    state.x = VIEW_W / 2;
    state.y = VIEW_H - 90;
    state.invuln = PLAYER_INVULN_TIME;
  }

  function isInvulnerable() {
    return state.invuln > 0;
  }

  function draw(ctx) {
    // Blink while invulnerable so the safe window is visible, not mysterious.
    if (state.invuln > 0 && Math.floor(state.invuln * 12) % 2 === 0) return;
    drawSkiff(ctx, state.x, state.y, state.thrust);
  }

  return { state, reset, update, tryFire, respawn, isInvulnerable, draw, COLORS };
}
