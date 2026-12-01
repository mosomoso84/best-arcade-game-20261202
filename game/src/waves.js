// The wave ladder: what each round sends, and how much faster it comes. This file
// is the escalation curve in one readable formula set — counts grow, intervals
// tighten, new kinds join, and every fifth wave brings a Maelstrom.
import { VIEW_W } from './config.js';

/** True on waves 5, 10, 15, ... : the readable cadence the pilot can anticipate. */
export function isBossWave(wave) {
  return wave % 5 === 0;
}

/** Everything spawns faster and dives harder as waves climb, on a smooth curve. */
export function speedScale(wave) {
  return 1 + 0.06 * (wave - 1);
}

/**
 * Build the spawn schedule for `wave`: a list of { t, kind, x, y } sorted by time.
 * The swarm is released in bursts so the screen reads as waves within the wave.
 */
export function waveSchedule(wave, random) {
  const spawns = [];
  const boss = isBossWave(wave);
  const drifters = Math.min(22, 4 + wave * 2);
  const gunners = wave >= 2 ? Math.min(7, wave - 1) : 0;
  const darters = wave >= 3 ? Math.min(9, Math.floor(wave * 0.8)) : 0;

  // Drifters in staggered lines: every 4th a gap the pilot can thread.
  const lineGap = Math.max(0.9, 1.6 - wave * 0.05);
  for (let i = 0; i < drifters; i += 1) {
    const line = Math.floor(i / 4);
    const slot = i % 4;
    spawns.push({
      t: line * lineGap + slot * 0.12,
      kind: 'drifter',
      x: (slot + 0.5) * (VIEW_W / 4) + random.range(-70, 70),
      y: -30,
    });
  }
  // Gunners claim lanes near the top early, so the ceiling starts biting.
  for (let i = 0; i < gunners; i += 1) {
    spawns.push({
      t: 0.8 + i * (2.2 - Math.min(1, wave * 0.1)),
      kind: 'gunner',
      x: random.range(90, VIEW_W - 90),
      y: random.range(90, 190),
    });
  }
  // Darters are released in small packs — the wave's sudden threats.
  for (let i = 0; i < darters; i += 1) {
    spawns.push({
      t: 2.5 + Math.floor(i / 3) * 3.0 + random.range(0, 0.8),
      kind: 'darter',
      x: random.range(60, VIEW_W - 60),
      y: -30,
    });
  }
  if (boss) {
    spawns.unshift({ t: 1.0, kind: 'maelstrom', x: VIEW_W / 2, y: -90 });
    // A thin escort so dodging the boss pattern still matters.
    for (let i = 0; i < 4; i += 1) {
      spawns.push({ t: 5 + i * 1.4, kind: 'drifter', x: random.range(100, VIEW_W - 100), y: -30 });
    }
  }
  spawns.sort((a, b) => a.t - b.t);
  return spawns;
}

/** The one-line threat caption shown under the wave banner. */
export function waveCaption(wave) {
  if (isBossWave(wave)) return 'MAELSTROM INBOUND';
  if (wave >= 3) return 'darters hunting';
  if (wave >= 2) return 'gunners on the ridge';
  return 'the swarm stirs';
}
