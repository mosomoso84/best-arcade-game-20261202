// The swarm: kind table (stats and per-kind update patterns), spawning and motion.
// Four kinds, each readable in one motion: drifters sag on a sine, darters hunt and
// dive, gunners hold a lane and pump amber rounds, the Maelstrom rains from centre.
import { VIEW_W, VIEW_H } from './config.js';
import { speedScale } from './waves.js';
import { drawDrifter, drawDarter, drawGunner, drawMaelstrom } from './sprites.js';

const KINDS = {
  drifter: { hp: 1, score: 10, radius: 14, fallSpeed: 62 },
  darter: { hp: 1, score: 25, radius: 12, diveSpeed: 430 },
  gunner: { hp: 2, score: 40, radius: 16, fireInterval: 2.2 },
  maelstrom: { hp: 28, score: 600, radius: 40, fireInterval: 2.6 },
};

export function createEnemies(random) {
  const active = [];

  /** Spawn one schedule entry; returns the live enemy. */
  function spawn(spec, wave) {
    const kind = KINDS[spec.kind];
    const enemy = {
      kind: spec.kind,
      x: spec.x,
      y: spec.y,
      hp: spec.kind === 'maelstrom' ? kind.hp + Math.floor(wave / 5) * 10 : kind.hp,
      radius: kind.radius,
      score: kind.score,
      age: 0,
      spin: random.range(0, Math.PI * 2),
      baseX: spec.x,
      // gunner/boss firing timers, darter dive state
      fireTimer: kind.fireInterval ? random.range(0.6, kind.fireInterval) : 0,
      diving: false,
      diveVx: 0,
      diveVy: 0,
      enterY: spec.y,
      arrived: spec.y > 0, // gunners start above the screen and settle into their lane
      laneY: spec.y,
    };
    active.push(enemy);
    return enemy;
  }

  /** Advance every enemy; enemy rounds are pushed into `shots`. */
  function update(dt, wave, playerPos, shots) {
    const scale = speedScale(wave);
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const e = active[i];
      e.age += dt;
      e.spin += dt * 2;
      if (e.kind === 'drifter') {
        e.y += KINDS.drifter.fallSpeed * scale * dt;
        e.x = e.baseX + Math.sin(e.age * 1.4 + e.spin) * 70;
      } else if (e.kind === 'darter') {
        if (!e.diving) {
          e.y += 120 * scale * dt;
          const dx = playerPos.x - e.x;
          if (e.y > 140) {
            e.diving = true;
            const dy = Math.max(60, playerPos.y - e.y);
            const len = Math.hypot(dx, dy);
            const speed = KINDS.darter.diveSpeed * Math.sqrt(scale);
            e.diveVx = (dx / len) * speed;
            e.diveVy = (Math.abs(dy) / len) * speed;
          }
        } else {
          e.x += e.diveVx * dt;
          e.y += e.diveVy * dt;
        }
      } else if (e.kind === 'gunner') {
        if (!e.arrived) {
          e.y += 160 * dt;
          if (e.y >= e.laneY) {
            e.y = e.laneY;
            e.arrived = true;
          }
        } else {
          e.x += Math.sin(e.age * 0.7 + e.spin) * 46 * dt;
          e.x = Math.min(VIEW_W - 40, Math.max(40, e.x));
          e.fireTimer -= dt * scale;
          if (e.fireTimer <= 0) {
            e.fireTimer = KINDS.gunner.fireInterval;
            e.recoil = 1;
            shots.fire(e.x, e.y + e.radius + 4, 0, 240 * Math.sqrt(scale));
          }
        }
      } else if (e.kind === 'maelstrom') {
        if (!e.arrived) {
          e.y += 90 * dt;
          if (e.y >= 140) {
            e.y = 140;
            e.arrived = true;
          }
        } else {
          e.x = VIEW_W / 2 + Math.sin(e.age * 0.5) * (VIEW_W * 0.28);
          e.fireTimer -= dt * scale;
          if (e.fireTimer <= 0) {
            e.fireTimer = KINDS.maelstrom.fireInterval;
            fireBossSalvo(e, shots, scale, playerPos);
          }
        }
      }
      if (e.recoil) e.recoil = Math.max(0, e.recoil - dt * 4);
      // Anything that sagged past the floor is gone (drifters and finished dives).
      if (e.y > VIEW_H + e.radius * 2 && e.kind !== 'gunner' && e.kind !== 'maelstrom') active.splice(i, 1);
      if (e.x < -60 || e.x > VIEW_W + 60) active.splice(i, 1);
    }
  }

  /** The boss pattern: a slow radial wheel plus two aimed shots — readable, dense. */
  function fireBossSalvo(e, shots, scale, playerPos) {
    const ringCount = 10;
    const spinOffset = e.age * 0.8;
    for (let i = 0; i < ringCount; i += 1) {
      const a = spinOffset + (i / ringCount) * Math.PI * 2;
      shots.fire(e.x, e.y, Math.cos(a) * 150 * scale, Math.sin(a) * 150 * scale + 60);
    }
    const dx = playerPos.x - e.x;
    const dy = Math.max(80, playerPos.y - e.y);
    const len = Math.hypot(dx, dy);
    const speed = 260 * scale;
    shots.fire(e.x, e.y, (dx / len) * speed, (dy / len) * speed);
  }

  function draw(ctx) {
    for (const e of active) {
      if (e.kind === 'drifter') drawDrifter(ctx, e.x, e.y, e.spin);
      else if (e.kind === 'darter') drawDarter(ctx, e.x, e.y, Math.atan2(e.diveVy || 1, e.diveVx || 0));
      else if (e.kind === 'gunner') drawGunner(ctx, e.x, e.y, e.recoil || 0);
      else drawMaelstrom(ctx, e.x, e.y, e.spin * 0.3, e.hp / KINDS.maelstrom.hp);
    }
  }

  function clear() {
    active.length = 0;
  }

  return { active, spawn, update, draw, clear, KINDS };
}
