// One place for every number the game is tuned by, so wave design, feel and balance
// are readable at a glance and nothing is hard-coded deep inside a subsystem.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60; // fixed physics tick; the loop never advances by a variable step

export const BEST_KEY = 'ion-drift-best-score';

// Player skiff
export const PLAYER_SPEED = 460;          // px/s
export const PLAYER_HIT_RADIUS = 9;       // forgiving hitbox, the drawn ship is bigger
export const PLAYER_FIRE_INTERVAL = 0.16; // seconds between shots while Space is held
export const PLAYER_LIVES = 3;
export const PLAYER_INVULN_TIME = 2.2;    // blink-and-immune window after a hit

export const PLAYER_BULLET_SPEED = 980;
export const PLAYER_BULLET_DAMAGE = 1;

// Ion orbs: they rise out of wrecks toward the swarm. Flying up into the swarm to
// siphon them before they escape is the risk the score pays for.
export const ORB_RISE_SPEED = 46;
export const ORB_ATTRACT_RADIUS = 120;    // orbs curve toward the skiff within this range
export const ORB_COLLECT_RADIUS = 22;
export const ORB_BASE_VALUE = 20;

// Combo: every kill raises the multiplier; it decays when you stop killing.
export const COMBO_MAX = 8;
export const COMBO_DECAY_TIME = 3.0;      // seconds without a kill before the chain snaps
export const WAVE_CLEAR_BONUS_PER_WAVE = 125;

// Wave pacing
export const WAVE_INTRO_TIME = 1.8;       // banner time before the swarm spawns
export const DEATH_PAUSE_TIME = 1.4;      // explosion hold after a hit before respawn / game over

// Palette: deep ion-night background, cyan for the player, warm for every threat,
// green for the reward. The nearest threat is always the warmest thing on screen.
export const COLORS = {
  background: '#070a16',
  scoreText: '#eaf6ff',
  dimText: '#7f93b8',
  accent: '#35e0d8',
  warning: '#ff4d5e',
  orb: '#5dff9a',
  orbCore: '#d9ffe8',
  playerBody: '#9ff3ea',
  playerTrim: '#18b7ad',
  bullet: '#b9fff7',
  enemyBullet: '#ffb14d',
  drifter: '#ff7a59',
  darter: '#ff4d88',
  gunner: '#ffc24d',
  boss: '#c94dff',
  bossCore: '#ffd9ff',
};
