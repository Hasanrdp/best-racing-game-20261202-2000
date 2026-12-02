// Drawing: the harbour at night, the circuit, the cars, the HUD and the
// screens. All drawing reads the world; nothing here changes it.

import { GAME, PALETTE, START } from './config.js';
import { TRACK, pointAt, trackBounds, nearestOnTrack } from './track.js';
import { mulberry32, range } from './random.js';
import { formatTime, kmh } from './world.js';

const DECOR_SEED = 20261202;

let decor = null;
function buildDecor() {
  if (decor) return decor;
  const rng = mulberry32(DECOR_SEED);
  const trees = [];
  const containers = [];
  const buoys = [];
  const bounds = trackBounds();
  // Trees and containers: random points that stay on the island, clear of
  // the asphalt but inside the land ribbon, so nothing floats on water.
  let guard = 0;
  while (trees.length < 120 && guard++ < 4000) {
    const x = range(rng, bounds.minX - 260, bounds.maxX + 260);
    const y = range(rng, bounds.minY - 260, bounds.maxY + 260);
    const near = nearestOnTrack(x, y);
    if (near.absOff > GAME.trackWidth / 2 + 70 && near.absOff < GAME.trackWidth / 2 + 140) {
      trees.push({ x, y, r: range(rng, 9, 16), hue: rng() });
    }
  }
  guard = 0;
  while (containers.length < 40 && guard++ < 4000) {
    const x = range(rng, bounds.minX - 200, bounds.maxX + 200);
    const y = range(rng, bounds.minY - 200, bounds.maxY + 200);
    const near = nearestOnTrack(x, y);
    if (near.absOff > GAME.trackWidth / 2 + 90 && near.absOff < GAME.trackWidth / 2 + 130) {
      containers.push({
        x,
        y,
        w: range(rng, 42, 66),
        h: 24,
        angle: range(rng, 0, Math.PI),
        color: ['#c94f2e', '#2e7fc9', '#c9a52e', '#3fae6a', '#8a5fc9'][Math.floor(rng() * 5)],
      });
    }
  }
  // Buoys bob on open water, well clear of the island.
  for (let i = 0; i < 26; i++) {
    let bx = 0;
    let by = 0;
    let tries = 0;
    do {
      bx = range(rng, bounds.minX - 500, bounds.maxX + 500);
      by = range(rng, bounds.minY - 500, bounds.maxY + 500);
      tries++;
    } while (nearestOnTrack(bx, by).absOff < 340 && tries < 40);
    buoys.push({ x: bx, y: by, phase: rng() * Math.PI * 2 });
  }
  // The lighthouse stands just outside the hairpin, off the asphalt.
  const hairpin = pointAt(0.4 * TRACK.length);
  const light = {
    x: hairpin.x + hairpin.ty * (GAME.trackWidth / 2 + 58),
    y: hairpin.y - hairpin.tx * (GAME.trackWidth / 2 + 58),
  };
  decor = { trees, containers, buoys, light };
  return decor;
}

function tracePath(ctx, inset = 0) {
  ctx.beginPath();
  const s = TRACK.samples;
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  return ctx;
}

function drawWater(ctx, cam, time) {
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.fillRect(cam.x - 700, cam.y - 450, 1400, 900);
  // Slow harbour swell: a few long sine strokes, drawn in screen space.
  ctx.strokeStyle = 'rgba(90, 170, 235, 0.30)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y0 = cam.y - 380 + row * 130 + Math.sin(time * 0.4 + row) * 12;
    ctx.beginPath();
    for (let x = cam.x - 700; x <= cam.x + 700; x += 40) {
      const y = y0 + Math.sin(x * 0.012 + time * 0.7 + row * 1.7) * 9;
      if (x === cam.x - 700) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Buoys bobbing on the water.
  const d = buildDecor();
  for (const b of d.buoys) {
    const bob = Math.sin(time * 1.3 + b.phase) * 3;
    ctx.fillStyle = '#ff5a3d';
    ctx.beginPath();
    ctx.arc(b.x, b.y + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 200, 120, 0.8)';
    ctx.fillRect(b.x - 1.5, b.y + bob - 9, 3, 7);
  }
}

function drawLand(ctx) {
  // The island the circuit sits on: a wide ribbon under the asphalt.
  tracePath(ctx);
  ctx.strokeStyle = PALETTE.land;
  ctx.lineWidth = GAME.trackWidth + 240;
  ctx.lineJoin = 'round';
  ctx.stroke();
  tracePath(ctx);
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = GAME.trackWidth + 150;
  ctx.stroke();
  tracePath(ctx);
  ctx.strokeStyle = PALETTE.landEdge;
  ctx.lineWidth = GAME.trackWidth + 135;
  ctx.stroke();
}

function drawTrack(ctx) {
  tracePath(ctx);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = GAME.trackWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Neon edge glow: cyan on the outside, magenta on the inside.
  tracePath(ctx);
  ctx.strokeStyle = 'rgba(34, 230, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 18]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Centre dashes.
  tracePath(ctx);
  ctx.strokeStyle = 'rgba(232, 230, 218, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the corners: a red/white line along the outside edge where
  // the track bends hard (the left edge of a clockwise circuit).
  const s = TRACK.samples;
  for (let i = 0; i < s.length; i += 3) {
    const a = s[i];
    const b = s[(i + 10) % s.length];
    const turn = Math.abs(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    if (turn > 0.10) {
      const nx = -a.ty;
      const ny = a.tx;
      const side = GAME.trackWidth / 2 + 6;
      ctx.fillStyle = Math.floor(i / 3) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.fillRect(a.x + nx * side - 8, a.y + ny * side - 8, 16, 16);
    }
  }
  // Start/finish: a checkered line across the asphalt.
  const p = pointAt(0);
  const nx = -p.ty;
  const ny = p.tx;
  const half = GAME.trackWidth / 2;
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = -half + (c + 0.5) * (GAME.trackWidth / cols);
      const across = (r - 0.5) * 7;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f2f0e6' : '#14161c';
      ctx.fillRect(
        p.x + p.tx * across + nx * along - GAME.trackWidth / cols / 2,
        p.y + p.ty * across + ny * along - 3.5,
        GAME.trackWidth / cols,
        7,
      );
    }
  }
}

function drawDecor(ctx, time) {
  const d = buildDecor();
  // Container yard: stacked boxes with a painted edge.
  for (const c of d.containers) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  // Trees: dark canopies with a neon rim on one side.
  for (const t of d.trees) {
    ctx.fillStyle = '#0e3a24';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 230, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, -0.6, 1.2);
    ctx.stroke();
  }
  // The lighthouse at the hairpin, sweeping its beam.
  const l = d.light;
  ctx.fillStyle = '#e8e6da';
  ctx.fillRect(l.x - 9, l.y - 26, 18, 52);
  ctx.fillStyle = '#d9393d';
  ctx.fillRect(l.x - 9, l.y - 26, 18, 12);
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.arc(l.x, l.y - 28, 7, 0, Math.PI * 2);
  ctx.fill();
  const beamAngle = time * 0.7;
  const grad = ctx.createLinearGradient(l.x, l.y - 28, l.x + Math.cos(beamAngle) * 260, l.y - 28 + Math.sin(beamAngle) * 260);
  grad.addColorStop(0, 'rgba(255, 210, 61, 0.20)');
  grad.addColorStop(1, 'rgba(255, 210, 61, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(l.x, l.y - 28);
  ctx.arc(l.x, l.y - 28, 260, beamAngle - 0.09, beamAngle + 0.09);
  ctx.closePath();
  ctx.fill();
}

function drawPickups(ctx, world, time) {
  for (const pk of world.pickups) {
    if (!pk.active) continue;
    const pulse = 1 + Math.sin(time * 4 + pk.phase) * 0.18;
    ctx.save();
    ctx.translate(pk.x, pk.y);
    ctx.scale(pulse, pulse);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    glow.addColorStop(0, 'rgba(34, 230, 255, 0.85)');
    glow.addColorStop(1, 'rgba(34, 230, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bff6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a2547';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, 0.5);
    ctx.restore();
  }
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Headlight beams cut the dark ahead of every car.
  ctx.rotate(car.angle);
  const beam = ctx.createLinearGradient(20, 0, 190, 0);
  beam.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
  beam.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.lineTo(190, -44);
  ctx.lineTo(190, 44);
  ctx.lineTo(18, 8);
  ctx.closePath();
  ctx.fill();
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  roundRect(ctx, -24, -11 + 3, 48, 24, 7);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.driver.dark;
  roundRect(ctx, -24, -12, 48, 24, 7);
  ctx.fill();
  ctx.fillStyle = car.driver.color;
  roundRect(ctx, -23, -11, 46, 22, 6);
  ctx.fill();
  // Roof and windshield.
  ctx.fillStyle = 'rgba(10, 20, 34, 0.85)';
  roundRect(ctx, -6, -8, 16, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 225, 255, 0.5)';
  ctx.fillRect(8, -8, 4, 16);
  // Racing stripe and number.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-22, -2.5, 44, 5);
  ctx.fillStyle = '#0a1420';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.number), -14, 0.5);
  // Brake lights.
  const braking = car.speed < 40 && car.driver.human;
  ctx.fillStyle = braking ? '#ff2d2d' : '#7a1010';
  ctx.fillRect(-24, -10, 3, 6);
  ctx.fillRect(-24, 4, 3, 6);
  // Nitro flame.
  if (car.nitroActive) {
    const flick = 14 + Math.sin(time * 40) * 5;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-24, -7);
    ctx.lineTo(-24 - flick, 0);
    ctx.lineTo(-24, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22e6ff';
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.lineTo(-24 - flick * 0.6, 0);
    ctx.lineTo(-24, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above the player car only, so the eye finds it at once.
  if (car.driver.human) {
    ctx.save();
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4, 12, 24, 0.7)';
    const w = ctx.measureText('YOU').width + 12;
    roundRect(ctx, car.x - w / 2, car.y - 46, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#7df3ff';
    ctx.fillText('YOU', car.x, car.y - 37);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, world) {
  const bounds = trackBounds();
  const w = 196;
  const h = 132;
  const x0 = 16;
  const y0 = GAME.viewHeight - h - 16;
  ctx.save();
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, x0, y0, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  const sx = (w - 16) / (bounds.maxX - bounds.minX);
  const sy = (h - 16) / (bounds.maxY - bounds.minY);
  const s = Math.min(sx, sy);
  const ox = x0 + 8 + ((w - 16) - (bounds.maxX - bounds.minX) * s) / 2;
  const oy = y0 + 8 + ((h - 16) - (bounds.maxY - bounds.minY) * s) / 2;
  const mx = (x) => ox + (x - bounds.minX) * s;
  const my = (y) => oy + (y - bounds.minY) * s;
  ctx.strokeStyle = 'rgba(238, 246, 255, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const samples = TRACK.samples;
  ctx.moveTo(mx(samples[0].x), my(samples[0].y));
  for (let i = 1; i < samples.length; i++) ctx.lineTo(mx(samples[i].x), my(samples[i].y));
  ctx.closePath();
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(mx(car.x), my(car.y), car.driver.human ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.human) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * Math.min(1, Math.max(0, frac))), h, h / 2);
  ctx.fill();
}

function drawHUD(ctx, world) {
  const player = world.player;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: position and lap.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, 16, 16, 250, 84, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(`P${player.position}`, 30, 52);
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`/ ${GAME.cars}`, 92, 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px Arial';
  ctx.fillText(`LAP ${Math.min(player.lap, GAME.laps)}/${GAME.laps}`, 30, 84);
  ctx.font = '15px Arial';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(formatTime(world.time * 1000), 148, 84);
  // Top-right: best lap and last lap.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, GAME.viewWidth - 266, 16, 250, 84, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px Arial';
  ctx.fillText('BEST LAP', GAME.viewWidth - 250, 38);
  ctx.fillText('LAST LAP', GAME.viewWidth - 250, 66);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px Arial';
  ctx.fillText(formatTime(player.bestLap), GAME.viewWidth - 150, 40);
  ctx.fillText(formatTime(player.lastLapMs), GAME.viewWidth - 150, 68);
  ctx.font = '12px Arial';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Harborlight Circuit  •  3 laps', GAME.viewWidth - 250, 90);
  // Bottom-right: speed, then the nitro meter on its own row below it,
  // so the number never sits on the label.
  ctx.fillStyle = PALETTE.hudBg;
  roundRect(ctx, GAME.viewWidth - 236, GAME.viewHeight - 124, 220, 108, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 46px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh(player.speed)), GAME.viewWidth - 36, GAME.viewHeight - 80);
  ctx.font = 'bold 13px Arial';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('km/h', GAME.viewWidth - 36, GAME.viewHeight - 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = player.nitroActive ? '#22e6ff' : PALETTE.neonAmber;
  ctx.font = 'bold 12px Arial';
  ctx.fillText(player.nitroActive ? 'NITRO!' : 'NITRO — SHIFT', GAME.viewWidth - 220, GAME.viewHeight - 40);
  bar(ctx, GAME.viewWidth - 220, GAME.viewHeight - 32, 188, 8, player.nitro / 100, player.nitroActive ? '#22e6ff' : PALETTE.neonAmber);
  // Position tower, right edge.
  const order = [...world.cars].sort((a, b) => a.position - b.position);
  ctx.textAlign = 'left';
  ctx.font = '13px Arial';
  order.forEach((car, i) => {
    const y = 128 + i * 22;
    ctx.fillStyle = 'rgba(4, 12, 24, 0.6)';
    roundRect(ctx, GAME.viewWidth - 148, y - 14, 132, 19, 6);
    ctx.fill();
    ctx.fillStyle = car.driver.color;
    ctx.fillRect(GAME.viewWidth - 144, y - 10, 10, 10);
    ctx.fillStyle = car.driver.human ? '#fff' : PALETTE.dim;
    ctx.font = car.driver.human ? 'bold 13px Arial' : '13px Arial';
    ctx.fillText(`${car.position}  ${car.driver.name}`, GAME.viewWidth - 128, y + 1);
  });
  drawMinimap(ctx, world);
  // Centre messages: FINAL LAP, WRONG WAY, lap times.
  if (world.messageTimer > 0 && world.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Arial';
    ctx.fillStyle = world.message === 'WRONG WAY' ? '#ff4d5e' : '#ffd23d';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.fillText(world.message, GAME.viewWidth / 2, 190);
    ctx.shadowBlur = 0;
  }
  if (player.wrongWayShown) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px Arial';
    ctx.fillStyle = '#ff4d5e';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.fillText('WRONG WAY', GAME.viewWidth / 2, 190);
    ctx.shadowBlur = 0;
  }
  if (world.lapEvent && world.state === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px Arial';
    ctx.fillStyle = '#7df3ff';
    ctx.fillText(`Lap ${world.lapEvent.lap - 1} — ${formatTime(world.lapEvent.ms)}`, GAME.viewWidth / 2, 232);
  }
  ctx.restore();
}

function drawCountdown(ctx, world) {
  const n = Math.ceil(world.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 120px Arial';
  ctx.fillStyle = '#ffd23d';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(n > 0 ? String(n) : 'GO!', GAME.viewWidth / 2, GAME.viewHeight / 2 + 40);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Hold UP to launch — Shift for nitro, Space to drift', GAME.viewWidth / 2, GAME.viewHeight / 2 + 96);
  ctx.restore();
}

function overlay(ctx, title, lines, accent = '#7df3ff') {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 10, 20, 0.62)';
  ctx.fillRect(0, 0, GAME.viewWidth, GAME.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px Arial';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(title, GAME.viewWidth / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px Arial';
  lines.forEach((line, i) => {
    ctx.fillText(line, GAME.viewWidth / 2, 310 + i * 34);
  });
  ctx.restore();
}

function drawTitle(ctx, world) {
  overlay(ctx, 'HARBORLIGHT', ['GRAND PRIX', '', 'A night race around the harbour — 3 laps, 8 cars, one finish line.', 'Arrows / WASD to drive  •  Space to drift  •  Shift for nitro  •  P to pause', '', 'PRESS ENTER TO RACE']);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Harborlight Circuit  •  4.2 km  •  8 drivers  •  night', GAME.viewWidth / 2, GAME.viewHeight - 40);
  ctx.restore();
}

function drawResults(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 10, 20, 0.72)';
  ctx.fillRect(0, 0, GAME.viewWidth, GAME.viewHeight);
  const playerRow = world.standings.find((r) => r.human);
  ctx.textAlign = 'center';
  ctx.fillStyle = playerRow.position === 1 ? '#ffd23d' : PALETTE.text;
  // Shrink the headline until it fits the screen with room to spare.
  const headline = playerRow.position === 1 ? 'YOU WIN THE HARBORLIGHT GP!' : `P${playerRow.position} — RACE COMPLETE`;
  let headlineSize = 46;
  ctx.font = `bold ${headlineSize}px Arial`;
  while (ctx.measureText(headline).width > GAME.viewWidth - 120 && headlineSize > 24) {
    headlineSize -= 2;
    ctx.font = `bold ${headlineSize}px Arial`;
  }
  ctx.fillText(headline, GAME.viewWidth / 2, 96);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px Arial';
  ctx.fillText(
    `Your best lap ${formatTime(playerRow.bestLapMs)}  •  Total ${formatTime(playerRow.totalMs)}`,
    GAME.viewWidth / 2,
    132,
  );
  // Standings table.
  const x0 = GAME.viewWidth / 2 - 300;
  const y0 = 168;
  ctx.textAlign = 'left';
  world.standings.forEach((row, i) => {
    const y = y0 + i * 40;
    ctx.fillStyle = row.human ? 'rgba(125, 243, 255, 0.14)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, x0, y, 600, 34, 8);
    ctx.fill();
    ctx.fillStyle = row.color;
    ctx.fillRect(x0 + 14, y + 11, 12, 12);
    ctx.fillStyle = row.human ? '#fff' : PALETTE.text;
    ctx.font = row.human ? 'bold 18px Arial' : '18px Arial';
    ctx.fillText(`P${row.position}`, x0 + 38, y + 23);
    ctx.fillText(`${row.name}  #${row.number}`, x0 + 96, y + 23);
    ctx.textAlign = 'right';
    ctx.font = '16px Arial';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(formatTime(row.totalMs), x0 + 586, y + 23);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7df3ff';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', GAME.viewWidth / 2, y0 + world.standings.length * 40 + 30);
  ctx.restore();
}

// The camera: follows the player with a lookahead in its direction of
// travel, smoothed so the view never jumps.
export function createCamera() {
  return { x: START.x, y: START.y, zoom: 0.78, angle: 0 };
}

export function updateCamera(cam, world, dt) {
  const player = world.player;
  const look = 130;
  const tx = player.x + Math.cos(player.angle) * look;
  const ty = player.y + Math.sin(player.angle) * look;
  const k = 1 - Math.exp(-4.5 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const targetZoom = player.nitroActive ? 0.7 : 0.78;
  cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-3 * dt));
}

export function render(ctx, world, cam, time) {
  ctx.save();
  ctx.clearRect(0, 0, GAME.viewWidth, GAME.viewHeight);
  // World space, centred on the camera.
  ctx.translate(GAME.viewWidth / 2, GAME.viewHeight / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawWater(ctx, cam, time);
  drawLand(ctx);
  drawTrack(ctx);
  drawDecor(ctx, time);
  drawPickups(ctx, world, time);
  drawParticles(ctx, world);
  // Cars behind the player draw first so the player stays on top.
  const order = [...world.cars].sort((a, b) => (a.driver.human ? 1 : 0) - (b.driver.human ? 1 : 0));
  for (const car of order) drawCar(ctx, car, time);
  ctx.restore();

  // Screen space: HUD and screens.
  if (world.state === 'racing' || world.state === 'paused' || world.state === 'finished') {
    drawHUD(ctx, world);
  }
  if (world.state === 'countdown') {
    drawHUD(ctx, world);
    drawCountdown(ctx, world);
  }
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'paused') {
    overlay(ctx, 'PAUSED', ['Press P to keep racing', 'M to mute, R to restart']);
  }
  if (world.state === 'finished' && world.standings) drawResults(ctx, world);
}
