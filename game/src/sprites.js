// Vector-drawn sprites: every ship, orb and round is stroked and filled with paths,
// so the game ships no image files and stays crisp at any size. One draw function
// per visible thing, all here, so art lives in exactly one place.
import { COLORS } from './config.js';

/** The player skiff: a cyan arrow with side pods and a thruster glow. */
export function drawSkiff(ctx, x, y, thrust) {
  ctx.save();
  ctx.translate(x, y);
  // thruster flame, flickering with the throttle
  const flame = 10 + thrust * 14 + Math.sin(performance.now() / 40) * 3;
  ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-5, 14);
  ctx.lineTo(0, 14 + flame);
  ctx.lineTo(5, 14);
  ctx.closePath();
  ctx.fill();
  // hull
  ctx.fillStyle = COLORS.playerBody;
  ctx.strokeStyle = COLORS.playerTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 8);
  ctx.lineTo(18, 14);
  ctx.lineTo(6, 12);
  ctx.lineTo(0, 16);
  ctx.lineTo(-6, 12);
  ctx.lineTo(-18, 14);
  ctx.lineTo(-12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // cockpit
  ctx.fillStyle = '#0d2b33';
  ctx.beginPath();
  ctx.ellipse(0, -4, 3.5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Drifter: a warm pentagon pod that sags through on a sine path. */
export function drawDrifter(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(spin) * 0.25);
  ctx.fillStyle = COLORS.drifter;
  ctx.strokeStyle = '#7a1f10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const r = 13;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe3d6';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Darter: a hot pink spike that aims itself at the pilot. */
export function drawDarter(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = COLORS.darter;
  ctx.strokeStyle = '#6b0e33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(9, -11);
  ctx.lineTo(0, -5);
  ctx.lineTo(-9, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Gunner: an amber hex holding a lane up top, muzzle facing down. */
export function drawGunner(ctx, x, y, recoil) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.gunner;
  ctx.strokeStyle = '#6e4a00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const r = 15;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4d3200';
  ctx.fillRect(-3, 6 - recoil * 3, 6, 12);
  ctx.restore();
}

/** Maelstrom boss: a big violet ring with a pulsing core and rotating arms. */
export function drawMaelstrom(ctx, x, y, spin, hpRatio) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.strokeStyle = COLORS.boss;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i / 4) * Math.PI * 2);
    ctx.fillStyle = COLORS.boss;
    ctx.fillRect(-6, -62, 12, 22);
    ctx.restore();
  }
  ctx.restore();
  const pulse = 18 + Math.sin(performance.now() / 150) * 3;
  ctx.fillStyle = hpRatio > 0.35 ? COLORS.bossCore : '#ff7ad1';
  ctx.beginPath();
  ctx.arc(x, y, pulse, 0, Math.PI * 2);
  ctx.fill();
}

/** Ion orb: a green bead with a bright core and a halo — the reward colour. */
export function drawOrb(ctx, x, y, phase) {
  const halo = 9 + Math.sin(phase) * 2;
  ctx.fillStyle = 'rgba(93, 255, 154, 0.22)';
  ctx.beginPath();
  ctx.arc(x, y, halo + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.orb;
  ctx.beginPath();
  ctx.arc(x, y, halo, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.orbCore;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

/** The player's rail round: a bright cyan lance. */
export function drawPlayerBullet(ctx, x, y) {
  ctx.fillStyle = COLORS.bullet;
  ctx.fillRect(x - 1.5, y - 9, 3, 14);
}

/** An enemy round: a fat amber pellet, unmistakably not yours. */
export function drawEnemyShot(ctx, x, y) {
  ctx.fillStyle = COLORS.enemyBullet;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 120, 0, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();
}
