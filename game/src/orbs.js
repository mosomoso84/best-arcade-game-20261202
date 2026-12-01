// Ion orbs: when a swarm unit dies it condenses into an orb that rises. Orbs drift
// up toward the swarm and off the top of the screen, so banking one means flying
// into danger — the core risk-reward of the scoring. Within reach of the skiff they
// curve in, which makes the reward feel grabbed rather than gifted.
import { ORB_RISE_SPEED, ORB_ATTRACT_RADIUS, ORB_COLLECT_RADIUS } from './config.js';
import { drawOrb } from './sprites.js';

export function createOrbs(random) {
  const active = [];

  /** A kill condenses into one orb; `value` is settled at pickup by the combo. */
  function spawnFromWreck(x, y) {
    active.push({
      x,
      y,
      vx: random.range(-24, 24),
      vy: -ORB_RISE_SPEED * random.range(0.8, 1.3),
      phase: random.range(0, Math.PI * 2),
      age: 0,
    });
  }

  function update(dt, playerPos) {
    const events = [];
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const orb = active[i];
      orb.age += dt;
      orb.phase += dt * 5;
      const dx = playerPos.x - orb.x;
      const dy = playerPos.y - orb.y;
      const dist = Math.hypot(dx, dy);
      if (dist < ORB_ATTRACT_RADIUS && dist > 0.001) {
        const pull = 320 * (1 - dist / ORB_ATTRACT_RADIUS);
        orb.vx += (dx / dist) * pull * dt;
        orb.vy += (dy / dist) * pull * dt;
      }
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (dist < ORB_COLLECT_RADIUS) {
        active.splice(i, 1);
        events.push({ x: orb.x, y: orb.y });
      } else if (orb.y < -16) {
        active.splice(i, 1); // escaped past the swarm — the greedy window closed
      }
    }
    return events;
  }

  function draw(ctx) {
    for (const orb of active) drawOrb(ctx, orb.x, orb.y, orb.phase);
  }

  function clear() {
    active.length = 0;
  }

  return { active, spawnFromWreck, update, draw, clear };
}
