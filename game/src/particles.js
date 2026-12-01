// Pooled particles for explosions, thruster sparks, orb pickup bursts and the
// floating score text that tells the pilot what every risk paid.
import { VIEW_H } from './config.js';

const MAX_PARTICLES = 600;
const MAX_TEXTS = 40;

export function createParticles() {
  const particles = [];
  const texts = [];

  function burst(x, y, color, count, speed, life = 0.6) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: life * (0.5 + Math.random() * 0.5),
        maxLife: life,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  /** Rising "+120" style feedback: where the points came from and how much. */
  function scoreText(x, y, label, color = '#eaf6ff', size = 18) {
    if (texts.length >= MAX_TEXTS) texts.shift();
    texts.push({ x, y, label, color, size, life: 1.1, maxLife: 1.1 });
  }

  /** A red ring marking the exact impact point, so every death has a visible cause. */
  function impactRing(x, y, color) {
    particles.push({ x, y, vx: 0, vy: 0, life: 0.5, maxLife: 0.5, size: 0, color, ring: true });
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y > VIEW_H + 20) particles.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.y -= 42 * dt;
      t.life -= dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const p of particles) {
      const fade = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = fade;
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (1 - fade) * 46 + 6, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.textAlign = 'center';
    for (const t of texts) {
      const fade = Math.max(0, Math.min(1, t.life / (t.maxLife * 0.6)));
      ctx.globalAlpha = fade;
      ctx.font = `bold ${t.size}px 'Segoe UI', system-ui, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.label, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  function clear() {
    particles.length = 0;
    texts.length = 0;
  }

  return { burst, scoreText, impactRing, update, draw, clear };
}
