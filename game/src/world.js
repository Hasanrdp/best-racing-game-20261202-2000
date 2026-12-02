// The race itself: cars, laps, positions, pickups and particles.
// Pure state plus step functions — no DOM, no canvas — so the same code
// runs in the browser and in a headless Node test.

import { GAME, CAR, DRIVERS, NITRO, RACE, START } from './config.js';
import { TRACK, pointAt, nearestOnTrack } from './track.js';
import { mulberry32, range } from './random.js';
import { aiDrive, gridSlot } from './ai.js';

const PICKUP_SPOTS = [
  { at: 0.10, side: -30 },
  { at: 0.27, side: 28 },
  { at: 0.44, side: -28 },
  { at: 0.58, side: 30 },
  { at: 0.74, side: -30 },
  { at: 0.90, side: 26 },
];

export function createRace(seed) {
  const rng = mulberry32(seed);
  const start = pointAt(0);
  const cars = DRIVERS.map((driver, i) => {
    const slot = gridSlot(i, GAME.cars);
    const back = slot.back;
    const p = pointAt(TRACK.length - back);
    const nx = -p.ty;
    const ny = p.tx;
    return {
      index: i,
      driver,
      x: p.x + nx * slot.side,
      y: p.y + ny * slot.side,
      angle: p.angle,
      vx: 0,
      vy: 0,
      speed: 0,
      // Distance along the loop from the start line, negative while the
      // car still sits behind it on the grid. Laps count only on real
      // crossings (see stepCar): the grid's first crossing is the start,
      // not a lap.
      trackDist: -back,
      lastLapMark: -back,
      prevNear: TRACK.length - back,
      lap: 1,
      progress: 0,
      position: i + 1,
      lane: range(rng, -34, 34),
      aiIndex: i,
      nitro: 40,
      nitroActive: false,
      drifting: false,
      finished: false,
      finishTime: null,
      lapStart: 0,
      lapTimes: [],
      bestLap: null,
      lastLapMs: null,
      wrongWay: 0,
      wrongWayShown: false,
      offTrack: false,
      ahead: null,
      aheadSide: 0,
      speedNorm: 0,
    };
  });
  // The player's car starts from pole; the grid above already orders it.
  const pickups = PICKUP_SPOTS.map((spot) => {
    const p = pointAt(spot.at * TRACK.length);
    const nx = -p.ty;
    const ny = p.tx;
    return {
      x: p.x + nx * spot.side,
      y: p.y + ny * spot.side,
      at: spot.at,
      active: true,
      respawn: 0,
      phase: rng() * Math.PI * 2,
    };
  });
  return {
    seed,
    rng,
    state: 'title',
    stateTime: 0,
    countdown: RACE.countdownSeconds,
    countShown: RACE.countdownSeconds + 1,
    time: 0,
    cars,
    pickups,
    particles: [],
    message: '',
    messageTimer: 0,
    player: cars[0],
    standings: null,
    raceNumber: 1,
    lapEvent: null,
    finishEvent: null,
    overtakeEvent: null,
  };
}

function spawnParticles(world, x, y, count, color, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: range(world.rng, life * 0.6, life),
      maxLife: life,
      color,
      size: range(world.rng, size * 0.6, size * 1.4),
    });
  }
  if (world.particles.length > 420) {
    world.particles.splice(0, world.particles.length - 420);
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.2 * dt;
    p.vy *= 1 - 2.2 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// One car's physics step. `input` is {up, down, left, right, drift, nitro}.
function stepCar(world, car, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;

  const top = car.nitroActive ? CAR.nitroTopSpeed : CAR.topSpeed;
  const accel = car.nitroActive ? CAR.nitroAccel : CAR.accel;

  if (input.up) {
    car.vx += fx * accel * dt;
    car.vy += fy * accel * dt;
  }
  if (input.down) {
    // Brake while moving forward, reverse once nearly stopped.
    const forwardSpeed = car.vx * fx + car.vy * fy;
    if (forwardSpeed > 30) {
      car.vx -= fx * CAR.brake * dt;
      car.vy -= fy * CAR.brake * dt;
    } else {
      car.vx -= fx * CAR.reverseAccel * dt;
      car.vy -= fy * CAR.reverseAccel * dt;
    }
  }

  // Drag, heavier off the asphalt.
  const near = nearestOnTrack(car.x, car.y);
  const half = GAME.trackWidth / 2;
  const off = Math.abs(near.lateral) > half;
  car.offTrack = off;
  const drag = off ? CAR.offTrackDrag : CAR.drag;
  const dragFactor = Math.max(0, 1 - drag * dt);
  car.vx *= dragFactor;
  car.vy *= dragFactor;

  // Grip: kill lateral velocity, less of it while drifting so the tail steps out.
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const lateralSpeed = car.vx * rx + car.vy * ry;
  const grip = car.drifting ? CAR.driftGrip : CAR.grip;
  const keptLateral = lateralSpeed * Math.exp(-grip * dt);
  car.vx = fx * forwardSpeed + rx * keptLateral;
  car.vy = fy * forwardSpeed + ry * keptLateral;

  // Cap speed.
  const sp = Math.hypot(car.vx, car.vy);
  if (sp > top) {
    car.vx *= top / sp;
    car.vy *= top / sp;
  }
  if (input.down && forwardSpeed < -CAR.reverseMax) {
    const f = -CAR.reverseMax / forwardSpeed;
    car.vx *= f;
    car.vy *= f;
  }

  // Steering: sharper at low speed, steadier flat out; drift adds yaw.
  const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 260);
  const yawRate = CAR.steer * (car.drifting ? 1.35 : 1) * (0.35 + 0.65 * speedFactor);
  if (steerInput !== 0 && Math.abs(forwardSpeed) > 12) {
    car.angle += steerInput * yawRate * dt * Math.sign(forwardSpeed);
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  car.speedNorm = Math.min(1, car.speed / CAR.nitroTopSpeed);

  // Drift state: handbrake + steering + speed, and it feeds the nitro meter.
  const wasDrifting = car.drifting;
  car.drifting = !!input.drift && Math.abs(steerInput) > 0 && car.speed > 180;
  if (car.drifting) {
    car.nitro = Math.min(NITRO.max, car.nitro + NITRO.driftGain * dt);
    if (world.rng() < 0.55) {
      const bx = car.x - fx * CAR.length * 0.45;
      const by = car.y - fy * CAR.length * 0.45;
      world.particles.push({
        x: bx + range(world.rng, -6, 6),
        y: by + range(world.rng, -6, 6),
        vx: range(world.rng, -14, 14),
        vy: range(world.rng, -14, 14),
        life: range(world.rng, 0.4, 0.8),
        maxLife: 0.8,
        color: '#cfd6dd',
        size: range(world.rng, 5, 10),
      });
    }
  }
  if (car.drifting && !wasDrifting && car.index === 0) {
    // First drift frame: a little puff so the move reads on screen.
    spawnParticles(world, car.x - fx * 20, car.y - fy * 20, 6, '#cfd6dd', 40, 0.5, 7);
  }

  // Nitro: hold Shift with meter left; flames and speed follow.
  const wantNitro = !!input.nitro && car.nitro > 1 && forwardSpeed > 60;
  if (wantNitro && !car.nitroActive) {
    spawnParticles(world, car.x - fx * 24, car.y - fy * 24, 8, '#22e6ff', 90, 0.35, 6);
  }
  car.nitroActive = wantNitro;
  if (car.nitroActive) {
    car.nitro = Math.max(0, car.nitro - NITRO.drain * dt);
    if (world.rng() < 0.7) {
      world.particles.push({
        x: car.x - fx * 24 + range(world.rng, -4, 4),
        y: car.y - fy * 24 + range(world.rng, -4, 4),
        vx: -fx * 120 + range(world.rng, -20, 20),
        vy: -fy * 120 + range(world.rng, -20, 20),
        life: 0.3,
        maxLife: 0.3,
        color: world.rng() < 0.5 ? '#22e6ff' : '#ff9a3d',
        size: range(world.rng, 4, 8),
      });
    }
  }

  // Soft wall: beyond the runoff, push back toward the centreline.
  const after = nearestOnTrack(car.x, car.y);
  if (Math.abs(after.lateral) > half + 64) {
    const push = (Math.abs(after.lateral) - (half + 64)) * 0.06;
    const sgn = after.lateral > 0 ? -1 : 1;
    const p = pointAt(after.distance);
    const nx = -p.ty;
    const ny = p.tx;
    car.x += nx * sgn * push;
    car.y += ny * sgn * push;
    car.vx *= 1 - 3 * dt;
    car.vy *= 1 - 3 * dt;
    if (world.rng() < 0.3 && car.speed > 200) {
      spawnParticles(world, car.x, car.y, 3, '#ffd23d', 120, 0.3, 4);
    }
  }

  // Progress along the loop, unwrapped so laps count.
  const beforeDist = car.trackDist;
  let delta = after.distance - car.prevNear;
  if (delta > TRACK.length / 2) delta -= TRACK.length;
  if (delta < -TRACK.length / 2) delta += TRACK.length;
  car.prevNear = after.distance;
  car.trackDist += delta;

  // Wrong way: losing ground along the loop while moving.
  if (delta < -0.5 && car.speed > 120) {
    car.wrongWay += dt;
  } else if (delta > 0.5) {
    car.wrongWay = 0;
  }
  car.wrongWayShown = car.wrongWay > 1.2;

  // Lap counting: a start-line crossing counts only when the car has
  // covered more than half a lap since the last counted crossing. That
  // keeps the grid's first crossing (the race start) from counting as a
  // lap, and stops start-line farming from counting one either.
  if (Math.floor(car.trackDist / TRACK.length) > Math.floor(beforeDist / TRACK.length)) {
    const crossedAt = Math.floor(car.trackDist / TRACK.length) * TRACK.length;
    if (car.trackDist - car.lastLapMark > TRACK.length * 0.5) {
      const lapMs = (world.time - car.lapStart) * 1000;
      car.lapTimes.push(lapMs);
      car.lastLapMs = lapMs;
      car.bestLap = car.bestLap === null ? lapMs : Math.min(car.bestLap, lapMs);
      car.lapStart = world.time;
      car.lap += 1;
      car.lastLapMark = crossedAt;
      if (car.index === 0) {
        world.lapEvent = { lap: car.lap, ms: lapMs };
        if (car.lap > GAME.laps) {
          world.finishEvent = { ms: world.time * 1000 };
        } else if (car.lap === GAME.laps) {
          world.message = 'FINAL LAP';
          world.messageTimer = 2.2;
        } else {
          world.message = `LAP ${car.lap}`;
          world.messageTimer = 1.6;
        }
      }
      if (car.lap > GAME.laps && !car.finished) {
        car.finished = true;
        car.finishTime = world.time;
      }
    }
  }
  car.progress = Math.max(0, Math.min(car.trackDist, GAME.laps * TRACK.length));
  return near;
}

function collideCars(world) {
  const cars = world.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 34;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const swap = 0.25;
        const avx = a.vx;
        const avy = a.vy;
        a.vx = a.vx * (1 - swap) + b.vx * swap;
        a.vy = a.vy * (1 - swap) + b.vy * swap;
        b.vx = b.vx * (1 - swap) + avx * swap;
        b.vy = b.vy * (1 - swap) + avy * swap;
      }
    }
  }
}

function updatePositions(world) {
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  const before = world.player.position;
  order.forEach((car, i) => {
    car.position = i + 1;
  });
  if (world.state === 'racing' && world.player.position < before) {
    world.overtakeEvent = { position: world.player.position };
  }
}

function updatePickups(world, dt) {
  for (const pk of world.pickups) {
    if (!pk.active) {
      pk.respawn -= dt;
      if (pk.respawn <= 0) pk.active = true;
      continue;
    }
    for (const car of world.cars) {
      const d = Math.hypot(car.x - pk.x, car.y - pk.y);
      if (d < 46) {
        pk.active = false;
        pk.respawn = 12;
        car.nitro = Math.min(NITRO.max, car.nitro + NITRO.pickup);
        spawnParticles(world, pk.x, pk.y, 10, '#22e6ff', 110, 0.5, 6);
        if (car.index === 0) world.pickupEvent = true;
        break;
      }
    }
  }
}

function finishStandings(world) {
  const order = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  // Cars still racing get a projected finish from their remaining distance.
  const rows = order.map((car, i) => {
    let totalMs;
    if (car.finished) {
      totalMs = car.finishTime * 1000;
    } else {
      const remaining = GAME.laps * TRACK.length - car.progress;
      const pace = Math.max(240, car.speed || 320);
      totalMs = world.time * 1000 + (remaining / pace) * 1000;
    }
    return {
      position: i + 1,
      name: car.driver.name,
      number: car.driver.number,
      color: car.driver.color,
      totalMs,
      bestLapMs: car.bestLap,
      human: car.driver.human,
      finished: car.finished,
    };
  });
  world.standings = rows;
}

// One fixed step of the race. Returns events the shell (sound, screens)
// reacts to; the world itself stays plain data.
export function stepWorld(world, playerInput, dt) {
  world.lapEvent = null;
  world.finishEvent = null;
  world.overtakeEvent = null;
  world.pickupEvent = false;
  world.stateTime += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;

  if (world.state === 'title') {
    // Cars idle on the grid; the camera drifts over the circuit.
    return {};
  }

  if (world.state === 'countdown') {
    const prev = Math.ceil(world.countdown);
    world.countdown -= dt;
    const now = Math.ceil(world.countdown);
    if (now !== prev && now > 0) world.countEvent = now;
    if (world.countdown <= 0) {
      world.state = 'racing';
      world.stateTime = 0;
      world.goEvent = true;
      for (const car of world.cars) car.lapStart = 0;
    }
    return { count: world.countEvent, go: world.goEvent };
  }

  if (world.state === 'paused') return {};

  if (world.state === 'finished') {
    stepParticles(world, dt);
    return {};
  }

  // Racing.
  world.time += dt;
  const player = world.player;
  for (const car of world.cars) {
    if (car.finished) continue;
    // Who is directly ahead, for AI lift-and-pass.
    car.ahead = null;
    let bestGap = 90;
    for (const other of world.cars) {
      if (other === car || other.finished) continue;
      const gap = other.trackDist - car.trackDist;
      if (gap > 0 && gap < bestGap) {
        const near = nearestOnTrack(other.x, other.y);
        const mine = nearestOnTrack(car.x, car.y);
        if (Math.abs(near.lateral - mine.lateral) < 44) {
          bestGap = gap;
          car.ahead = other;
          car.aheadSide = near.lateral > mine.lateral ? 1 : -1;
        }
      }
    }
    const input = car.driver.human
      ? playerInput
      : aiDrive(car, player.progress, dt);
    stepCar(world, car, input, dt);
  }
  collideCars(world);
  updatePositions(world);
  updatePickups(world, dt);
  stepParticles(world, dt);

  if (world.finishEvent || player.finished) {
    // Let the moment land, then show the results.
    if (!world.finishTimer) world.finishTimer = 0;
    world.finishTimer += dt;
    if (world.finishTimer > 1.6 && world.state === 'racing') {
      finishStandings(world);
      world.state = 'finished';
      world.stateTime = 0;
    }
  }
  return {
    lap: world.lapEvent,
    finish: world.finishEvent,
    overtake: world.overtakeEvent,
    pickup: world.pickupEvent,
  };
}

export function startCountdown(world) {
  world.state = 'countdown';
  world.stateTime = 0;
  world.countdown = RACE.countdownSeconds;
  world.countShown = RACE.countdownSeconds + 1;
  world.time = 0;
  world.message = '';
  world.messageTimer = 0;
}

export function newRace(seed) {
  const world = createRace(seed);
  world.raceNumber = 1;
  return world;
}

export function formatTime(ms) {
  if (ms === null || ms === undefined || !isFinite(ms)) return '--:--.---';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.floor(ms % 1000);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function kmh(speed) {
  return Math.round(speed * 0.72);
}

export { START, TRACK };
