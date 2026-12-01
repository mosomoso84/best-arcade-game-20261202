// The scrolling ion-night behind everything: three parallax star layers plus a slow
// nebula band. Pure decoration — it never touches gameplay state.
import { VIEW_W, VIEW_H } from './config.js';

const LAYERS = [
  { count: 70, speed: 24, size: 1.0, alpha: 0.35 },
  { count: 45, speed: 58, size: 1.6, alpha: 0.6 },
  { count: 22, speed: 110, size: 2.4, alpha: 0.95 },
];

export function createStarfield(random) {
  const stars = [];
  for (const layer of LAYERS) {
    for (let i = 0; i < layer.count; i += 1) {
      stars.push({
        x: random.range(0, VIEW_W),
        y: random.range(0, VIEW_H),
        speed: layer.speed,
        size: layer.size * random.range(0.7, 1.3),
        alpha: layer.alpha * random.range(0.6, 1),
      });
    }
  }

  function update(dt) {
    for (const star of stars) {
      star.y += star.speed * dt;
      if (star.y > VIEW_H) {
        star.y -= VIEW_H;
        star.x = random.range(0, VIEW_W);
      }
    }
  }

  function draw(ctx, time) {
    // A faint drifting nebula glow so the night is not flat black.
    const glow = ctx.createRadialGradient(VIEW_W * 0.5, (time * 18) % (VIEW_H * 2) - VIEW_H * 0.5, 60, VIEW_W * 0.5, (time * 18) % (VIEW_H * 2) - VIEW_H * 0.5, 620);
    glow.addColorStop(0, 'rgba(38, 60, 130, 0.20)');
    glow.addColorStop(1, 'rgba(7, 10, 22, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const star of stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#cfe6ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  return { update, draw };
}
