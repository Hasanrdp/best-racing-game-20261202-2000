// Harborlight Grand Prix — entry point.
// Boots the canvas, runs the loop, and wires input, sound and screens.
// ?shot=start|play|drift|end&seed=7 stages a screenshot instead of playing.

import { GAME } from './config.js';
import { createRace, startCountdown, stepWorld, newRace } from './world.js';
import { render, createCamera, updateCamera } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { prepareShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = GAME.viewWidth;
canvas.height = GAME.viewHeight;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = params.get('seed');
const seed = seedParam ? hashSeed(seedParam) : (Date.now() % 2147483647);

const input = createInput();
input.attach();
const audio = createAudio();

let world;
let cam = createCamera();
let shotMode = false;
let shotFrames = 0;

if (shotName) {
  shotMode = true;
  const staged = prepareShot(shotName, seed, cam);
  world = staged.world;
  cam = staged.cam;
} else {
  world = createRace(seed);
}

let lastTime = performance.now();
let elapsed = 0;

// A small read-only handle for play-testing (screenshots, live checks):
// the race state, clock and player car, without touching the game.
window.__harbor = {
  get state() {
    return world.state;
  },
  get time() {
    return world.time;
  },
  get player() {
    const p = world.player;
    return { speed: p.speed, lap: p.lap, position: p.position, x: p.x, y: p.y, nitro: p.nitro };
  },
  get standings() {
    return world.standings;
  },
};

function handleEvents(events) {
  if (!events) return;
  if (events.go) {
    audio.count(true);
    audio.startMusic();
    world.goEvent = false;
  }
  if (events.count !== undefined && events.count !== null) {
    audio.count(false);
    world.countEvent = null;
  }
  if (events.lap) audio.lap();
  if (events.finish) {
    audio.finish();
    audio.stopMusic();
  }
  if (events.pickup) audio.pickup();
  if (events.overtake) audio.overtake();
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;

  const keys = input.poll();
  if (keys.mutePressed) audio.setMuted(!audio.isMuted());

  if (!shotMode) {
    if (keys.pausePressed && (world.state === 'racing' || world.state === 'countdown')) {
      world.state = 'paused';
      world.stateTime = 0;
    } else if (keys.pausePressed && world.state === 'paused') {
      world.state = 'racing';
      world.stateTime = 0;
    }
    if (keys.restartPressed && world.state !== 'title') {
      world = createRace((Date.now() % 2147483647) + world.raceNumber);
      world.raceNumber += 1;
      startCountdown(world);
    }
    if (world.state === 'title' && keys.confirmPressed) {
      audio.resume();
      startCountdown(world);
      audio.count(false);
    } else if (world.state === 'finished' && keys.confirmPressed) {
      world = newRace((Date.now() % 2147483647) + world.raceNumber);
      world.raceNumber += 1;
      startCountdown(world);
      audio.startMusic();
    }
  }

  const events = stepWorld(world, keys, dt);
  handleEvents(events);
  updateCamera(cam, world, dt);
  render(ctx, world, cam, elapsed);

  if (shotMode) {
    shotFrames++;
    if (shotFrames === 5) {
      window.__shotReady = true;
      document.title = `shot:${shotName}:ready`;
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
