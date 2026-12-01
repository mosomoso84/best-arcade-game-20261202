// The swarm's rounds: amber pellets with their own velocity, fired by gunners and
// by the Maelstrom boss. Same shape as bullets.js, opposite side of the war.
import { VIEW_W, VIEW_H } from './config.js';
import { drawEnemyShot } from './sprites.js';

const MAX_SHOTS = 240;

export function createEnemyShots() {
  const active = [];

  function fire(x, y, vx, vy) {
    if (active.length >= MAX_SHOTS) return;
    active.push({ x, y, vx, vy, radius: 4.5 });
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const s = active[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > VIEW_H + 20 || s.y < -20 || s.x < -20 || s.x > VIEW_W + 20) active.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const s of active) drawEnemyShot(ctx, s.x, s.y);
  }

  function clear() {
    active.length = 0;
  }

  return { active, fire, update, draw, clear };
}
