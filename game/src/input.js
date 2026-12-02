// Keyboard input: arrows / WASD to drive, Space to drift, Shift for
// nitro, P or Escape to pause, M to mute, Enter to confirm screens.
// The game reads a plain object each step, so scripted tests can drive
// the same code path with a fake input object.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
  ShiftLeft: 'nitro',
  ShiftRight: 'nitro',
  Enter: 'confirm',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
};

export function createInput() {
  const state = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
    confirm: false,
    pause: false,
    mute: false,
    restart: false,
  };
  // Edge-triggered presses: true for exactly one step after the key goes down.
  const pressed = { confirm: false, pause: false, mute: false, restart: false };

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (['up', 'down', 'left', 'right', 'drift', 'nitro'].includes(name)) {
      event.preventDefault();
    }
    if (name === 'confirm' || name === 'pause' || name === 'mute' || name === 'restart') {
      if (!state[name]) pressed[name] = true;
    }
    state[name] = true;
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    state[name] = false;
  }

  function attach() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function detach() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  // Snapshot for one step; pressed flags clear after they are read.
  function poll() {
    const snap = { ...state };
    snap.confirmPressed = pressed.confirm;
    snap.pausePressed = pressed.pause;
    snap.mutePressed = pressed.mute;
    snap.restartPressed = pressed.restart;
    pressed.confirm = false;
    pressed.pause = false;
    pressed.mute = false;
    pressed.restart = false;
    return snap;
  }

  return { state, attach, detach, poll };
}

// A scripted driver for tests and staged screenshots: it steers toward a
// point on the racing line and holds the throttle, like a simple bot.
export function botInputFor(car, targetX, targetY, wantNitro) {
  const dx = targetX - car.x;
  const dy = targetY - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    up: Math.abs(diff) < 1.9,
    down: false,
    left: diff < -0.06,
    right: diff > 0.06,
    drift: false,
    nitro: !!wantNitro && Math.abs(diff) < 0.25,
    confirm: false,
    pause: false,
    mute: false,
    restart: false,
    confirmPressed: false,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
  };
}
