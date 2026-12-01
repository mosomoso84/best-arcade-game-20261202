// Screenshot staging: each scene in shots.json maps to a script the main loop
// simulates deterministically (seeded), so the shots are real renders of real play,
// just steered to a readable moment instead of left to chance.
//
// A script says, per simulated second `t`: where the pilot wants to go, whether the
// guns are open, and when the scene is ready for its one paint.

export const SHOT_SCRIPTS = {
  // The cover: mid-wave-1, chain running, orbs rising past the skiff.
  cover: {
    invulnerable: true,
    input(t) {
      return {
        dir: { dx: Math.sin(t * 1.1) > 0 ? 1 : -1, dy: 0 },
        firing: true,
      };
    },
    ready(t, world) {
      return t > 12 && world.state.combo >= 3 && world.state.phase === 'fight';
    },
    maxTime: 40,
  },
  // Deeper in: wave 2 with gunners on the ridge and darters due.
  play: {
    invulnerable: true,
    input(t) {
      return {
        dir: { dx: Math.round(Math.sin(t * 0.7)), dy: Math.round(Math.sin(t * 0.31 + 1)) },
        firing: true,
      };
    },
    ready(t, world) {
      return world.state.wave >= 2 && world.state.phase === 'fight' && world.state.waveTime > 4 && t > 20;
    },
    maxTime: 90,
  },
  // The banner moment: the wave number filling the screen over the fresh swarm.
  wave: {
    invulnerable: true,
    input() {
      return { dir: { dx: 0, dy: 0 }, firing: false };
    },
    ready(t, world) {
      return world.state.wave >= 2 && world.state.phase === 'banner' && world.state.phaseTime > 0.5;
    },
    maxTime: 90,
  },
  // The receipt: the run ends on camera, three lives spent, final score shown.
  over: {
    invulnerable: true,
    input(t) {
      return { dir: { dx: t < 7 ? Math.round(Math.sin(t * 2)) : 0, dy: 0 }, firing: t < 7 };
    },
    plan(t, world) {
      // spend two lives visibly, then take a round through for the last one
      if (t > 8 && world.state.lives === 3) world.stagedDeath();
    },
    ready(t, world) {
      return world.state.phase === 'over' && world.state.phaseTime > 0.5;
    },
    maxTime: 40,
  },
};
