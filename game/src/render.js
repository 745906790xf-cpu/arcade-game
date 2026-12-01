// Starlight Salvage — the renderer. One job: draw the world on the canvas
// (space, skiff, orbs, mines, drones, pickups) plus the HUD and the title /
// pause / game-over panels. It reads state, it never changes it.
import { DRONE, FIELD, HUD, MINE, ORB, PALETTE, PICKUP, PLAYER } from './config.js';

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.backgroundTop);
  gradient.addColorStop(1, PALETTE.backgroundBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const blob of state.nebulae) {
    const nebula = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.radius);
    nebula.addColorStop(0, blob.colour === 'A' ? PALETTE.nebulaA : PALETTE.nebulaB);
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(blob.x - blob.radius, blob.y - blob.radius, blob.radius * 2, blob.radius * 2);
  }
  for (const star of state.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.bright ? PALETTE.starBright : PALETTE.starDim;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawOrb(ctx, orb) {
  const radius = ORB.radius * (1 + 0.14 * Math.sin(orb.pulse));
  const colour = orb.volatile ? PALETTE.volatile : PALETTE.orb;
  const core = orb.volatile ? PALETTE.volatileCore : PALETTE.orbCore;
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = 18;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  if (orb.volatile) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMine(ctx, mine) {
  ctx.save();
  ctx.translate(mine.x, mine.y);
  ctx.rotate(mine.angle);
  const pulse = 1 + 0.08 * Math.sin(mine.angle * 3);
  ctx.shadowColor = PALETTE.mine;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.mineCore;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const tip = i % 2 === 0;
    const radius = (tip ? MINE.radius + 8 : MINE.radius - 3) * pulse;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.mine;
  ctx.beginPath();
  ctx.arc(0, 0, MINE.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3, -3, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDrone(ctx, drone) {
  ctx.save();
  ctx.translate(drone.x, drone.y);
  ctx.rotate(drone.angle);
  ctx.shadowColor = PALETTE.drone;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.drone;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-16, -5);
  ctx.lineTo(-16, 5);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.droneEye;
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, pickup) {
  const radius = PICKUP.radius * (1 + 0.12 * Math.sin(pickup.pulse));
  ctx.save();
  ctx.translate(pickup.x, pickup.y);
  ctx.shadowColor = pickup.kind === 'shield' ? PALETTE.shield : PALETTE.repair;
  ctx.shadowBlur = 16;
  if (pickup.kind === 'shield') {
    ctx.fillStyle = PALETTE.shield;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#04222e';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.repair;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#062b14';
    ctx.fillRect(-2.5, -8, 5, 16);
    ctx.fillRect(-8, -2.5, 16, 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const player = state.player;
  const blink = state.invulnerable > 0 && Math.floor(state.time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  // Tractor beam cone toward the nearest orb in range.
  let nearest = null;
  let nearestDist = Infinity;
  for (const orb of state.orbs) {
    const dist = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = orb;
    }
  }
  if (nearest !== null && nearestDist < PLAYER.tractorRadius + 30) {
    const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    ctx.save();
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, nearestDist, 0);
    beam.addColorStop(0, 'rgba(55, 244, 255, 0.35)');
    beam.addColorStop(1, 'rgba(55, 244, 255, 0.02)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(nearestDist, -13);
    ctx.lineTo(nearestDist, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Shield ring.
  if (state.shield) {
    ctx.strokeStyle = 'rgba(75, 225, 255, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius + 12 + 2 * Math.sin(state.time * 4), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Surge ring.
  if (state.pulseFlash > 0) {
    ctx.strokeStyle = `rgba(55, 244, 255, ${state.pulseFlash * 2.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.pulseRadius * (1 - state.pulseFlash), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!blink) {
    ctx.rotate(player.angle);
    const speed = Math.hypot(player.vx, player.vy);
    // Engine flame, longer the faster the skiff flies.
    if (speed > 40) {
      const flame = 10 + Math.min(16, speed / 26) + Math.random() * 4;
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.playerHull;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-18, 6);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.playerDark;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-18, 6);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = PALETTE.playerCockpit;
    ctx.beginPath();
    ctx.arc(6, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPopups(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  for (const popup of state.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
    ctx.fillStyle = popup.colour;
    // Keep popup text on the canvas even when the skiff hugs an edge.
    const x = Math.min(FIELD.width - 90, Math.max(90, popup.x));
    ctx.fillText(popup.text, x, popup.y);
  }
  ctx.globalAlpha = 1;
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = PALETTE.playerHull;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The HUD: big score top centre, lives top left, wave top right. */
function drawHud(ctx, state) {
  ctx.textBaseline = 'alphabetic';
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.font = `bold ${HUD.labelSize}px system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('HULL', HUD.cornerPad, HUD.top + 16);
  for (let i = 0; i < state.lives; i += 1) {
    drawShipIcon(ctx, HUD.cornerPad + 58 + i * 30, HUD.top + 12, 1);
  }
  if (state.shield) {
    ctx.fillStyle = PALETTE.shield;
    ctx.font = `bold ${HUD.labelSize}px system-ui, sans-serif`;
    ctx.fillText('SHIELD', HUD.cornerPad + 58 + state.lives * 30 + 8, HUD.top + 16);
  }
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold ${HUD.labelSize}px system-ui, sans-serif`;
  ctx.fillText('SCORE', FIELD.width / 2, HUD.top + 16);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold ${HUD.scoreSize}px system-ui, sans-serif`;
  ctx.fillText(String(state.score), FIELD.width / 2, HUD.top + 58);
  // Combo under the score.
  if (state.combo > 1) {
    const left = Math.max(0, state.lastPickupAt + 3 - state.time);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, HUD.top + 86);
    ctx.fillStyle = 'rgba(255, 210, 63, 0.35)';
    ctx.fillRect(FIELD.width / 2 - 50, HUD.top + 92, 100, 5);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(FIELD.width / 2 - 50, HUD.top + 92, 100 * (left / 3), 5);
  }
  // Wave, top right, with the salvage quota bar under it.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold ${HUD.labelSize}px system-ui, sans-serif`;
  ctx.fillText('WAVE', FIELD.width - HUD.cornerPad, HUD.top + 16);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold ${HUD.waveSize}px system-ui, sans-serif`;
  ctx.fillText(String(state.wave), FIELD.width - HUD.cornerPad, HUD.top + 46);
  const barWidth = 130;
  const barX = FIELD.width - HUD.cornerPad - barWidth;
  const barY = HUD.top + 56;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRect(ctx, barX, barY, barWidth, 8, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.orb;
  const fraction = Math.min(1, state.collectedThisWave / state.quota);
  if (fraction > 0) {
    roundRect(ctx, barX, barY, barWidth * fraction, 8, 4);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`SALVAGE ${state.collectedThisWave}/${state.quota}`, FIELD.width - HUD.cornerPad, barY + 24);
}

function drawBanner(ctx, state) {
  if (state.bannerTime <= 0) return;
  const alpha = Math.min(1, state.bannerTime / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(state.banner, FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(state.bannerSub, FIELD.width / 2, 284);
  ctx.restore();
}

function drawPanel(ctx, title, lines, accent) {
  const width = 640;
  const height = 120 + lines.length * 36;
  const x = (FIELD.width - width) / 2;
  const y = (FIELD.height - height) / 2 - 20;
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, height, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(title, FIELD.width / 2, y + 74);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, FIELD.width / 2, y + 118 + i * 36);
  });
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 13, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawPanel(ctx, 'STARLIGHT SALVAGE', [
    'Tractor the gold orbs. Dodge the mines. Outrun the hunters.',
    'Chain pickups for a COMBO up to x8 — purple orbs pay 5x, near mines.',
    'WASD / ARROWS or MOUSE to fly · SPACE / CLICK tractor surge',
    'P pause · M mute · R restart',
    'PRESS SPACE OR CLICK TO LAUNCH',
    state.best > 0 ? `BEST SCORE  ${state.best}` : 'NO SALVAGE LOGGED YET — FLY, PILOT',
  ], PALETTE.playerHull);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 13, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawPanel(ctx, 'PAUSED', ['P or CLICK to keep flying'], PALETTE.textDim);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 2, 6, 0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const cause = state.deathCause === 'drone'
    ? 'A HUNTER DRONE RAN YOU DOWN'
    : 'YOUR HULL MET A MINE';
  drawPanel(ctx, 'GAME OVER', [
    cause,
    `FINAL SCORE  ${state.score}`,
    `WAVE REACHED  ${state.wave}`,
    `BEST SCORE  ${Math.max(state.best, state.score)}`,
    'R or CLICK — FLY AGAIN',
  ], PALETTE.danger);
  ctx.restore();
}

function drawHint(ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(174, 185, 221, 0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS or MOUSE fly · SPACE / CLICK tractor surge · P pause · M mute', FIELD.width / 2, FIELD.height - 12);
}

/** Draw one frame. `screen` is 'title' | 'play' | 'over'; `paused` overlays. */
export function render(ctx, state, screen, paused) {
  ctx.save();
  if (state.shake > 0) {
    const magnitude = state.shake * 22;
    ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
  }
  drawBackground(ctx, state);
  for (const orb of state.orbs) drawOrb(ctx, orb);
  for (const pickup of state.pickups) drawPickup(ctx, pickup);
  for (const mine of state.mines) drawMine(ctx, mine);
  for (const drone of state.drones) drawDrone(ctx, drone);
  drawPlayer(ctx, state);
  drawPopups(ctx, state);
  ctx.restore();

  // Red flash on a hit.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 30, ${state.flash * 0.45})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  drawHud(ctx, state);
  if (screen === 'play') drawBanner(ctx, state);
  if (screen === 'title') drawTitle(ctx, state);
  else if (screen === 'over') drawGameOver(ctx, state);
  else if (paused) drawPaused(ctx);
  else drawHint(ctx);
}
