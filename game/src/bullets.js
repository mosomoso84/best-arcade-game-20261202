// The skiff's own rounds: a flat pool of upward lances. Firing, motion and removal
// live here; hit resolution lives in world.js.
import { PLAYER_BULLET_SPEED, VIEW_H } from './config.js';
import { drawPlayerBullet } from './sprites.js';

const MAX_BULLETS = 80;

export function createBullets() {
  const active = [];

  function fire(x, y) {
    if (active.length >= MAX_BULLETS) return;
    active.push({ x, y, vy: -PLAYER_BULLET_SPEED, radius: 3 });
  }

  function update(dt) {
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const b = active[i];
      b.y += b.vy * dt;
      if (b.y < -20) active.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const b of active) drawPlayerBullet(ctx, b.x, b.y);
  }

  function clear() {
    active.length = 0;
  }

  return { active, fire, update, draw, clear };
}
