// Harborlight Grand Prix — configuration.
// A night race around a harbour circuit: one closed loop, eight cars,
// three laps. Everything that tunes the feel of the race lives here.

export const GAME = {
  title: 'Harborlight Grand Prix',
  trackName: 'Harborlight Circuit',
  laps: 3,
  cars: 8,
  // World units are pixels on the circuit map; the camera zooms out from them.
  trackWidth: 116,
  viewWidth: 1280,
  viewHeight: 720,
};

// The circuit centreline, clockwise, as control points for a Catmull-Rom
// loop. The shape is the point: a long waterfront straight at the bottom,
// a lighthouse hairpin on the right, S-curves through the container yard
// at the top, and a bridge chicane down the left side.
export const TRACK_POINTS = [
  [567, 2606],
  [1283, 2673],
  [2052, 2606],
  [2862, 2511],
  [3537, 2349],
  [3996, 1998],
  [4131, 1512],
  [3942, 1053],
  [3375, 783],
  [2673, 891],
  [2133, 581],
  [1458, 662],
  [945, 972],
  [621, 1458],
  [486, 1998],
];

// Start/finish sits on the waterfront straight, pointing east.
export const START = { x: 1283, y: 2673, angle: 0 };

export const DRIVERS = [
  { name: 'Mara Voss',   color: '#ff4d5e', dark: '#a3121f', number: 7,  human: true },
  { name: 'Kaito Ren',   color: '#ffb02e', dark: '#8a5200', number: 11, human: false },
  { name: 'Lena Marsh',  color: '#37e0a0', dark: '#0a6b44', number: 23, human: false },
  { name: 'Dario Flint', color: '#4da6ff', dark: '#124a8a', number: 5,  human: false },
  { name: 'Suki Tanaka', color: '#e06bff', dark: '#6b1a86', number: 31, human: false },
  { name: 'Omar Haddad', color: '#f2f2f2', dark: '#5c5c5c', number: 18, human: false },
  { name: 'Petra Novak', color: '#8aff4d', dark: '#2f6b0a', number: 44, human: false },
  { name: 'Felix Grant', color: '#ff7a3d', dark: '#7a2c05', number: 9,  human: false },
];

// Arcade handling numbers. Speeds are world pixels per second.
export const CAR = {
  length: 46,
  width: 22,
  accel: 320,
  brake: 560,
  reverseAccel: 220,
  reverseMax: 150,
  topSpeed: 400,
  nitroTopSpeed: 560,
  nitroAccel: 500,
  drag: 0.42,
  offTrackDrag: 2.4,
  grip: 7.5,
  driftGrip: 2.1,
  steer: 2.55,
  steerAtSpeed: 1.15,
};

export const NITRO = {
  max: 100,
  pickup: 26,
  driftGain: 9,
  drain: 42,
};

export const RACE = {
  countdownSeconds: 3,
  // Rubber-banding: how much an AI car's pace bends toward the player.
  rubberBand: 0.055,
  aiSkill: [0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79],
};

export const PALETTE = {
  waterDeep: '#081f3a',
  water: '#0d3058',
  waterLine: '#1a4a7a',
  land: '#14352a',
  landEdge: '#1f5238',
  sand: '#4a4030',
  asphalt: '#23262e',
  asphaltEdge: '#3a3f4d',
  kerbRed: '#d9393d',
  kerbWhite: '#e8e6da',
  line: '#e8e6da',
  neonCyan: '#22e6ff',
  neonMagenta: '#ff4dd2',
  neonAmber: '#ffb02e',
  hudBg: 'rgba(4, 12, 24, 0.84)',
  hudLine: 'rgba(120, 200, 255, 0.35)',
  text: '#eef6ff',
  dim: '#9db8cc',
};
