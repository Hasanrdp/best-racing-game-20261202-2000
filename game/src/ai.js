// AI drivers: each follows the racing line with its own lateral offset
// and skill, brakes for corners, and bends its pace toward the player's
// so the field stays in a fight instead of spreading out and vanishing.

import { pointAt, bendAhead, TRACK } from './track.js';
import { CAR, RACE } from './config.js';

// Where an AI car aims: a point ahead on the centreline, shifted sideways
// by its lane offset so the field fans out instead of queuing.
export function aiTarget(car, distance) {
  const look = 90 + car.speed * 0.55;
  const p = pointAt(distance + look);
  const nx = -p.ty;
  const ny = p.tx;
  return {
    x: p.x + nx * car.lane,
    y: p.y + ny * car.lane,
    angle: p.angle,
  };
}

// Corner speed: slow for a bend, flat out on a straight, scaled by skill.
export function aiCornerSpeed(car, distance, skill) {
  const bend = bendAhead(distance, 260);
  const corner = 400 - bend * 260;
  return corner * (0.86 + skill * 0.14);
}

// One AI step: returns throttle / brake / steering inputs for the car.
export function aiDrive(car, playerProgress, dt) {
  const target = aiTarget(car, car.trackDist);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const skill = RACE.aiSkill[car.aiIndex % RACE.aiSkill.length];
  let targetSpeed = aiCornerSpeed(car, car.trackDist, skill);

  // Rubber-band: a car a long way behind the player gains pace, one far
  // ahead eases off, so the race never turns into a lonely time trial.
  const gap = playerProgress - car.progress;
  targetSpeed *= 1 + Math.max(-0.12, Math.min(0.12, gap * RACE.rubberBand));

  // A car right ahead: lift and steer around it instead of ramming it.
  let steerBias = 0;
  if (car.ahead) {
    targetSpeed = Math.min(targetSpeed, car.ahead.speed * 0.96 + 40);
    steerBias = car.aheadSide * 0.5;
  }

  const braking = car.speed > targetSpeed + 25;
  return {
    up: !braking && Math.abs(diff) < 2.2,
    down: braking,
    left: diff < -0.05 + steerBias,
    right: diff > 0.05 + steerBias,
    drift: false,
    nitro: false,
  };
}

// Spread the field across the grid: two columns behind the start line,
// staggered so nobody starts on top of anyone else.
export function gridSlot(index, total) {
  const row = Math.floor(index / 2);
  const col = index % 2;
  const back = 64 + row * 58;
  const side = (col === 0 ? -1 : 1) * 26;
  return { back, side };
}

export { CAR, TRACK };
