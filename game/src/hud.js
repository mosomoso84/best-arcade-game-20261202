// The cabinet furniture: score, combo chain, wave count, lives, the wave banner,
// the title card and the game-over receipt. Every number the pilot must never lose
// track of lives here, in the arcade layout: score on top, lives in the corner,
// wave in its own slot.
import { VIEW_W, VIEW_H, COLORS } from './config.js';
import { waveCaption } from './waves.js';

const HUD_FONT = "'Segoe UI', system-ui, sans-serif";

function digits(value) {
  return value.toLocaleString('en-US');
}

/** The in-play HUD, drawn every frame above the action. */
export function drawPlayHud(ctx, game) {
  // Top-centre: the score, the biggest number on the screen.
  ctx.textAlign = 'center';
  ctx.font = `bold 15px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText('SCORE', VIEW_W / 2, 30);
  ctx.font = `bold 40px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.scoreText;
  ctx.fillText(digits(game.score), VIEW_W / 2, 68);
  // The chain, when it is running, right under the score it multiplies.
  if (game.combo > 1) {
    ctx.font = `bold 20px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText(`CHAIN x${game.combo}`, VIEW_W / 2, 94);
  }

  // Top-left slot: the wave number.
  ctx.textAlign = 'left';
  ctx.font = `bold 15px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText('WAVE', 28, 30);
  ctx.font = `bold 34px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.warning;
  ctx.fillText(String(game.wave), 28, 64);

  // Top-right corner: the lives, as little skiffs, plus the visit best under them.
  ctx.textAlign = 'right';
  ctx.font = `bold 15px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText('LIVES', VIEW_W - 28, 30);
  for (let i = 0; i < game.lives; i += 1) {
    drawMiniSkiff(ctx, VIEW_W - 40 - i * 34, 54);
  }
  ctx.font = `bold 14px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText(`BEST ${digits(game.best)}`, VIEW_W - 28, 88);
}

function drawMiniSkiff(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.85, 0.85);
  ctx.fillStyle = COLORS.playerBody;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The full-screen caption between waves, fading in and out on `t` (0..1). */
export function drawWaveBanner(ctx, wave, t) {
  const alpha = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.textAlign = 'center';
  ctx.font = `bold 64px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`WAVE ${wave}`, VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.font = `bold 22px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText(waveCaption(wave), VIEW_W / 2, VIEW_H / 2 + 12);
  ctx.restore();
}

/** The attract screen: name, the one rule, and the launch prompt. */
export function drawTitleScreen(ctx, best, time) {
  ctx.textAlign = 'center';
  const glow = 0.75 + Math.sin(time * 2) * 0.25;
  ctx.save();
  ctx.globalAlpha = glow;
  ctx.font = `bold 92px ${HUD_FONT}`;
  const grad = ctx.createLinearGradient(VIEW_W / 2 - 320, 0, VIEW_W / 2 + 320, 0);
  grad.addColorStop(0, '#35e0d8');
  grad.addColorStop(0.5, '#eaf6ff');
  grad.addColorStop(1, '#c94dff');
  ctx.fillStyle = grad;
  ctx.fillText('ION DRIFT', VIEW_W / 2, 250);
  ctx.restore();

  ctx.font = `bold 20px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText('shoot the swarm — siphon the rising orbs — chain the kills', VIEW_W / 2, 300);

  ctx.font = `18px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.scoreText;
  ctx.fillText('ARROWS / WASD fly the skiff', VIEW_W / 2, 380);
  ctx.fillText('SPACE fires; grab orbs high in the swarm to grow the chain', VIEW_W / 2, 408);
  ctx.fillText('every 5th wave a Maelstrom rains', VIEW_W / 2, 436);

  if (Math.floor(time * 2) % 2 === 0) {
    ctx.font = `bold 26px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('PRESS SPACE TO LAUNCH', VIEW_W / 2, 540);
  }
  if (best > 0) {
    ctx.font = `bold 16px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText(`BEST ${digits(best)}`, VIEW_W / 2, 590);
  }
}

/** The game-over receipt: the final score first, then where the run ended. */
export function drawGameOverScreen(ctx, game, time) {
  ctx.fillStyle = 'rgba(4, 6, 14, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';

  ctx.font = `bold 72px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.warning;
  ctx.fillText('GAME OVER', VIEW_W / 2, 230);

  ctx.font = `bold 20px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.dimText;
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 300);
  ctx.font = `bold 56px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.scoreText;
  ctx.fillText(digits(game.score), VIEW_W / 2, 356);

  ctx.font = `bold 22px ${HUD_FONT}`;
  ctx.fillStyle = COLORS.warning;
  ctx.fillText(`REACHED WAVE ${game.wave}`, VIEW_W / 2, 412);
  if (game.score >= game.best && game.score > 0) {
    ctx.font = `bold 22px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.orb;
    ctx.fillText('NEW BEST RUN', VIEW_W / 2, 446);
  } else {
    ctx.font = `bold 18px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText(`BEST ${digits(game.best)}`, VIEW_W / 2, 446);
  }

  if (Math.floor(time * 2) % 2 === 0) {
    ctx.font = `bold 24px ${HUD_FONT}`;
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('PRESS SPACE TO RELAUNCH', VIEW_W / 2, 540);
  }
}
