// Staged screenshot states: ?shot=start|play|drift|end&seed=7.
// Each one drives the real race code with scripted inputs at a fixed step,
// so a screenshot is a render of the game itself, not a mock-up.

import { createRace, startCountdown, stepWorld } from './world.js';
import { aiTarget } from './ai.js';
import { botInputFor } from './input.js';
import { TRACK } from './track.js';

const DT = 1 / 60;

function botFor(world, car) {
  const target = aiTarget(car, car.trackDist);
  return botInputFor(car, target.x, target.y, true);
}

function runFor(world, seconds, drivePlayer) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const input = drivePlayer ? drivePlayer(world, i) : botFor(world, world.player);
    stepWorld(world, input, DT);
    if (world.state === 'finished') break;
  }
}

function settleCamera(cam, world, seconds) {
  // Camera smoothing is time-based; a few settle steps keep the staged
  // frame framed the way a live player would see it.
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const dx = world.player.x - cam.x;
    const dy = world.player.y - cam.y;
    const k = 1 - Math.exp(-4.5 * DT);
    cam.x += dx * k;
    cam.y += dy * k;
  }
}

// Title screen: the grid under the lights, cars waiting.
export function stageStart(world, cam) {
  return { world, cam };
}

// Mid-race, lap 1, the field bunched into the lighthouse hairpin.
export function stagePlay(world, cam) {
  startCountdown(world);
  runFor(world, 3.4, null);
  // Drive until the player reaches the hairpin, so the shot shows the
  // corner, the lighthouse and the field fighting for the same asphalt.
  let guard = 0;
  while (world.player.trackDist < 0.34 * TRACK.length && guard++ < 60 * 40) {
    stepWorld(world, botFor(world, world.player), DT);
  }
  settleCamera(cam, world, 1.5);
  return { world, cam };
}

// A drift through the lighthouse hairpin, nitro lit, smoke behind the car.
export function stageDrift(world, cam) {
  startCountdown(world);
  runFor(world, 3.4, null);
  // Drive to the hairpin apex, then slide through it: full lock,
  // handbrake and nitro, the way a player would take the corner.
  // The burst is short — a long slide scrubs all the speed off.
  let guard = 0;
  while (world.player.trackDist < 0.35 * TRACK.length && guard++ < 60 * 40) {
    stepWorld(world, botFor(world, world.player), DT);
  }
  const player = world.player;
  player.nitro = 90;
  // A short, punchy slide: full lock only while the handbrake is down,
  // then straighten — a long held lock spins the car and scrubs its speed.
  for (let i = 0; i < 40; i++) {
    const sliding = i >= 8 && i < 24;
    const input = {
      up: true,
      down: false,
      left: false,
      right: sliding,
      drift: sliding,
      nitro: true,
      confirm: false,
      pause: false,
      mute: false,
      restart: false,
      confirmPressed: false,
      pausePressed: false,
      mutePressed: false,
      restartPressed: false,
    };
    stepWorld(world, input, DT);
  }
  settleCamera(cam, world, 0.3);
  return { world, cam };
}

// The results screen after a full three-lap race, bot-driven.
export function stageEnd(world, cam) {
  startCountdown(world);
  runFor(world, 3.4, null);
  let guard = 0;
  while (world.state !== 'finished' && guard++ < 60 * 240) {
    stepWorld(world, botFor(world, world.player), DT);
  }
  settleCamera(cam, world, 1);
  return { world, cam };
}

export function prepareShot(name, seed, cam) {
  const world = createRace(seed);
  if (name === 'start') return stageStart(world, cam);
  if (name === 'drift') return stageDrift(world, cam);
  if (name === 'end') return stageEnd(world, cam);
  return stagePlay(world, cam);
}
